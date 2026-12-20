"use client";
import { useAuthContext } from "@/app/provider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Play,
  Download,
  Trash2,
  Loader2,
  RefreshCw,
  Film,
  Plus,
  MoreVertical,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState, useRef } from "react";
import toast from "react-hot-toast";
import { triggerConfetti } from "@/lib/confetti";
import { useCreationContext } from "@/_context/CreationContext";
import { authedFetch } from "@/lib/authedFetch";
import { downloadVideoFile } from "@/lib/downloadVideo";

// One page of videos per request — keeps the initial dashboard payload small.
const PAGE_SIZE = 12;

// Native date formatting replaces the moment.js dependency (~290KB).
const DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : DATE_FORMATTER.format(date);
};

// Mirrors the server-side status filter so an in-place update can drop a video
// out of the current tab without a round trip.
const matchesFilter = (status, filter) => {
  if (filter === "all") return true;
  if (filter === "ready") return status === "completed";
  if (filter === "rendering") return status === "pending" || status === "generating";
  if (filter === "failed") return status === "failed";
  return true;
};

function VideoList() {
  const [videoList, setVideoList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [filter, setFilter] = useState("all");
  const [justCompletedId, setJustCompletedId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [retryingId, setRetryingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const router = useRouter();
  const { user } = useAuthContext();
  const { resetFormData, setFormData } = useCreationContext();
  const pollingIntervals = useRef(new Map());

  const getVideoTitle = (v) => {
    const title = v?.title?.trim();
    if (title && title !== "w" && title !== "W") return title;
    return v?.topic?.trim() || "Untitled Short";
  };

  useEffect(() => {
    if (user?.id) fetchVideos({ offset: 0, append: false, showLoading: true });
  }, [user, filter]);

  // Clean up all polling intervals on unmount
  useEffect(() => {
    return () => {
      pollingIntervals.current.forEach((intervalId) => clearInterval(intervalId));
      pollingIntervals.current.clear();
    };
  }, []);

  // When the user comes back to the tab, refresh immediately instead of waiting
  // for the next polling tick — every poll is skipped while the tab is hidden.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (!document.hidden && user?.id) {
        fetchVideos({ offset: 0, append: false, showLoading: false });
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [user, filter]);

  // Check URL query parameters or session storage for celebration triggers
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("completed") === "true" || params.get("celebrate") === "true") {
        triggerConfetti();
        toast.success("🎉 Video generation completed!", { duration: 5000 });
        const newUrl = window.location.pathname;
        window.history.replaceState({}, "", newUrl);
      }
    }
  }, []);

  const fetchVideos = async ({
    offset = 0,
    append = false,
    showLoading = true,
  } = {}) => {
    if (!user?.id) return;
    if (append) setLoadingMore(true);
    else if (showLoading) setLoading(true);

    try {
      const params = new URLSearchParams({
        status: filter,
        limit: String(PAGE_SIZE),
        offset: String(offset),
      });
      const resp = await authedFetch(`/api/v1/videos?${params}`);
      const data = await resp.json();
      const page = data?.videos ?? [];

      setVideoList((prev) => (append ? [...prev, ...page] : page));
      setHasMore(Boolean(data?.hasMore));
      setNextOffset(data?.nextOffset ?? offset + page.length);

      // Poll any pending or generating videos on this page.
      page
        .filter((v) => v.status === "pending" || v.status === "generating")
        .forEach((v) => startPollingVideo(v.id));
    } catch (err) {
      console.error("Error fetching video list:", err);
    } finally {
      if (append) setLoadingMore(false);
      else if (showLoading) setLoading(false);
    }
  };

  const startPollingVideo = (videoId) => {
    if (pollingIntervals.current.has(videoId)) return;

    const intervalId = setInterval(async () => {
      // Skip the network round trip entirely while the tab is in the background.
      if (document.hidden) return;

      try {
        const resp = await authedFetch(`/api/v1/videos/${videoId}`);
        if (!resp.ok) return;
        const video = await resp.json();

        if (video?.status === "completed" || video?.status === "failed") {
          clearInterval(intervalId);
          pollingIntervals.current.delete(videoId);

          if (video?.status === "completed") {
            // 🎉 Trigger celebratory confetti animation!
            triggerConfetti();
            resetFormData();
            const title = getVideoTitle(video);
            toast.success(`🎉 "${title}" is ready!`, { duration: 5000 });
            setJustCompletedId(videoId);
            setTimeout(() => setJustCompletedId(null), 8000);
          } else if (video?.status === "failed") {
            toast.error("Video rendering failed");
          }

          // Update the card in place — no full refetch, so the list never
          // flickers or collapses back to the first page.
          setVideoList((prev) =>
            prev
              .map((v) =>
                v.id === videoId
                  ? {
                      ...v,
                      status: video.status,
                      currentStep: video.currentStep,
                      progress: video.status === "completed" ? 100 : v.progress,
                      downloadUrl: video.downloadUrl ?? v.downloadUrl,
                      thumbnailUrl: video.images?.[0] ?? v.thumbnailUrl,
                      language: video.language ?? v.language,
                    }
                  : v
              )
              .filter((v) => matchesFilter(v.status, filter))
          );
        }
      } catch (err) {
        console.error("Polling error for video", videoId, err);
      }
    }, 4000);

    pollingIntervals.current.set(videoId, intervalId);
  };

  const handleLoadMore = () => {
    fetchVideos({ offset: nextOffset, append: true, showLoading: false });
  };

  const handleRetry = async (videoId) => {
    if (!user?.id || retryingId) return;
    setRetryingId(videoId);
    try {
      const resp = await authedFetch(`/api/v1/videos/${videoId}`);
      if (!resp.ok) throw new Error("Could not load video settings");
      const fullVideo = await resp.json();
      setFormData((prev) => ({
        ...prev,
        title: fullVideo?.title || "",
        topic: fullVideo?.topic || "",
        script: fullVideo?.script || "",
        videoStyle: fullVideo?.videoStyle || "",
        caption: fullVideo?.caption || null,
        filmGrain: Boolean(fullVideo?.caption?.filmGrain),
        voice: fullVideo?.voice || "",
        language: fullVideo?.language || "english",
      }));
      router.push("/review-step");
    } catch (err) {
      toast.error(err.message || "Failed to load video for retry");
    } finally {
      setRetryingId(null);
    }
  };

  const handleDownload = async (video) => {
    if (!video?.id || downloadingId) return;
    setDownloadingId(video.id);
    try {
      await downloadVideoFile(video.id, getVideoTitle(video));
    } catch (err) {
      toast.error(err.message || "Failed to download video");
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDelete = async (videoId) => {
    if (!user?.id) return;
    setDeletingId(videoId);
    try {
      const resp = await authedFetch(`/api/v1/videos/${videoId}`, {
        method: "DELETE",
      });
      if (!resp.ok) {
        const data = await resp.json().catch(() => ({}));
        throw new Error(data?.error || "Failed to delete video");
      }

      // Stop polling this video, if a job was still running.
      const intervalId = pollingIntervals.current.get(videoId);
      if (intervalId) {
        clearInterval(intervalId);
        pollingIntervals.current.delete(videoId);
      }

      setVideoList((prev) => prev.filter((v) => v.id !== videoId));
      toast.success("Video deleted");
    } catch (err) {
      console.error("Delete error:", err);
      toast.error(err.message || "Failed to delete video");
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  };

  const getStatusBadge = (status, isJustCompleted) => {
    if (isJustCompleted) {
      return (
        <Badge className="bg-primary text-primary-foreground animate-pulse font-semibold">
          🎉 Just Ready!
        </Badge>
      );
    }
    switch (status) {
      case "completed":
        return (
          <Badge className="bg-accent text-accent-foreground">Ready</Badge>
        );
      case "generating":
      case "pending":
        return (
          <Badge className="bg-accent text-accent-foreground">
            <Loader2 className="w-3 h-3 mr-1 animate-spin" />
            Rendering
          </Badge>
        );
      case "failed":
        return <Badge variant="destructive">Failed</Badge>;
      default:
        return (
          <Badge className="bg-accent text-accent-foreground">Pending</Badge>
        );
    }
  };

  const getLanguageBadge = (language) => {
    const lang = (language || "english").toLowerCase();
    const label =
      lang === "marathi" ? "Marathi" : lang === "hindi" ? "Hindi" : "English";
    const flag = lang === "english" ? "🇬🇧" : "🇮🇳";
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#191d1b]/75 px-2.5 py-1 text-[11px] font-medium text-[#f2efe5]">
        <span className="text-sm leading-none">{flag}</span>
        <span>{label}</span>
      </span>
    );
  };

  const getBgColor = (index) => {
    const colors = [
      "bg-primary/10",
      "bg-accent",
      "bg-secondary",
      "bg-chart-4/10",
      "bg-chart-2/10",
      "bg-chart-3/10",
    ];
    return colors[index % colors.length];
  };

  const filterTabs = (
    <Tabs defaultValue="all" value={filter} onValueChange={setFilter}>
      <TabsList>
        <TabsTrigger value="all">All</TabsTrigger>
        <TabsTrigger value="ready">Ready</TabsTrigger>
        <TabsTrigger value="rendering">Rendering</TabsTrigger>
        <TabsTrigger value="failed">Failed</TabsTrigger>
      </TabsList>
    </Tabs>
  );

  if (loading) {
    return (
      <div>
        <div className="mb-6">{filterTabs}</div>
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="animate-pulse">
              <div className="aspect-[2/3] rounded-xl bg-muted" />
              <div className="space-y-3 pt-3">
                <div className="h-4 w-3/4 rounded bg-muted" />
                <div className="h-3 w-1/2 rounded bg-muted" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Tabs */}
      <div className="mb-6">{filterTabs}</div>

      {videoList?.length === 0 ? (
        <div className="flex flex-col items-center justify-center mt-16 gap-5 p-12 border border-border rounded-xl bg-card">
          <Film className="size-16 text-muted-foreground opacity-50" />
          <h2 className="text-muted-foreground text-lg font-medium !mb-0">
            {filter === "all"
              ? "You haven't created any videos yet."
              : `No ${filter} videos found.`}
          </h2>
          <Link href="/script-step">
            <Button size="lg" className="gap-2 shadow-none" onClick={() => resetFormData()}>
              <Plus className="size-4" />
              Create New Video
            </Button>
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
            {videoList?.map((video, index) => {
              const videoTitle = getVideoTitle(video);
              const isJustCompleted = justCompletedId === video.id;
              return (
                <Card
                  key={video.id}
                  className={`group min-w-0 gap-0 overflow-visible rounded-none border-0 bg-transparent py-0 shadow-none ${
                    isJustCompleted ? "ring-2 ring-primary ring-offset-4 ring-offset-background" : ""
                  }`}
                >
                  {/* Thumbnail Area */}
                  <div
                    className={`${getBgColor(index)} relative aspect-[2/3] w-full overflow-hidden rounded-xl`}
                  >
                    {/* Language Badge */}
                    <div className="pointer-events-none absolute left-2 top-2 z-10">
                      {getLanguageBadge(video?.language)}
                    </div>

                    {video?.thumbnailUrl ? (
                      <>
                        <div className="absolute inset-0 bg-muted" />
                        <Image
                          src={video.thumbnailUrl}
                          alt={videoTitle}
                          fill
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, (max-width: 1536px) 25vw, 16vw"
                          // Thumbnails live on S3. Loading them straight from the
                          // bucket (unoptimized) avoids Next's image-optimizer
                          // proxy, which can time out on slow/large remote files.
                          unoptimized
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            // If S3 is unreachable, fall back to the text placeholder.
                            const el = e.currentTarget;
                            el.style.display = "none";
                            const parent = el.parentElement;
                            const fallback = parent?.querySelector(
                              "[data-thumb-fallback]",
                            );
                            if (fallback) fallback.style.display = "flex";
                          }}
                          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                        <div
                          data-thumb-fallback
                          className="absolute inset-0 hidden flex-col items-center justify-center gap-4 bg-primary/20 px-4 text-center text-primary"
                        >
                          <Film className="size-12" />
                          <span className="font-semibold text-base">
                            {videoTitle.split(" ").slice(0, 2).join(" ")}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-primary/20 px-4 text-center text-primary">
                        <Film className="size-12" />
                        <span className="font-semibold text-base">
                          {videoTitle.split(" ").slice(0, 2).join(" ")}
                        </span>
                      </div>
                    )}

                    {/* Overlay gradient */}
                    {video?.thumbnailUrl && (
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/10" />
                    )}

                    {/* Keep card actions visible on touch screens and reveal them on hover. */}
                    <div className="absolute inset-0 z-10 flex items-center justify-center bg-transparent opacity-100 transition-opacity md:bg-black/20 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                      {video.status === "completed" && (
                        <Link
                          href={`/play-video/${video.id}`}
                          aria-label={`Play ${videoTitle}`}
                          className="flex size-11 items-center justify-center rounded-full bg-black/65 text-white transition-transform hover:scale-105"
                        >
                          <Play className="ml-0.5 size-5 fill-current" />
                        </Link>
                      )}
                      {video.status === "failed" && (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="gap-1.5"
                          disabled={retryingId === video.id}
                          onClick={() => handleRetry(video.id)}
                        >
                          {retryingId === video.id ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="size-3.5" />
                          )}
                          Retry
                        </Button>
                      )}
                      {(video.status === "pending" ||
                        video.status === "generating") && (
                        <div className="w-3/4 rounded-lg bg-black/65 px-3 py-2 text-white">
                          <div className="mb-2 flex items-center justify-between text-xs font-medium">
                            <span>Rendering</span>
                            <Loader2 className="size-3 animate-spin" />
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/25">
                            <div
                              className="h-full rounded-full bg-primary transition-all duration-500"
                              style={{ width: `${Math.max(4, video.progress ?? 0)}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Delete control (top-right, revealed on hover or focus) */}
                    <div className="absolute right-2 top-2 z-20 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
                      {confirmDeleteId === video.id ? (
                        <div className="flex items-center gap-1 rounded-lg bg-card/95 p-1 shadow-sm">
                          <span className="whitespace-nowrap px-2 text-xs font-medium">
                            Delete?
                          </span>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="h-7"
                            disabled={deletingId === video.id}
                            onClick={() => handleDelete(video.id)}
                          >
                            {deletingId === video.id ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              <Trash2 className="size-3" />
                            )}
                            <span className="sr-only">Confirm delete</span>
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            className="h-7"
                            disabled={deletingId === video.id}
                            onClick={() => setConfirmDeleteId(null)}
                            aria-label="Cancel delete"
                          >
                            <span className="sr-only">Cancel</span>
                            ×
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="secondary"
                          size="icon"
                          className="size-8 rounded-full bg-black/60 text-white hover:bg-black/80 hover:text-white"
                          title="Delete video"
                          aria-label="Delete video"
                          onClick={() => setConfirmDeleteId(video.id)}
                        >
                          <MoreVertical className="size-4" />
                        </Button>
                      )}
                    </div>

                  </div>

                  {/* Video Info */}
                  <div className="flex min-w-0 items-start gap-2.5 pt-3">
                    <Link
                      href={video?.id ? `/play-video/${video.id}` : "#"}
                      aria-label={`View ${videoTitle}`}
                      title={videoTitle}
                      className="min-w-0 flex-1"
                    >
                      <h2 className="mb-0 truncate text-sm font-semibold leading-5 tracking-normal">
                        {videoTitle}
                      </h2>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        <span>{formatDate(video?.createdAt)}</span>
                        <span aria-hidden="true">·</span>
                        {getStatusBadge(video.status, isJustCompleted)}
                      </div>
                    </Link>
                    {video.status === "completed" && video?.downloadUrl && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 shrink-0 rounded-full"
                        title="Download video"
                        aria-label={`Download ${videoTitle}`}
                        disabled={downloadingId === video.id}
                        onClick={() => handleDownload(video)}
                      >
                        {downloadingId === video.id ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Download className="size-4" />
                        )}
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {hasMore && (
            <div className="flex mt-10 justify-center">
              <Button
                variant="outline"
                size="lg"
                className="gap-2"
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Loading…
                  </>
                ) : (
                  "Load more"
                )}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default VideoList;
