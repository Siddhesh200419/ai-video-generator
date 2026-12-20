"use client";
import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Check,
  Download,
  Link as LinkIcon,
  Loader2,
  Pencil,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import dynamic from "next/dynamic";
import toast from "react-hot-toast";

const ReelPlayer = dynamic(
  () => import("../play-video/_components/ReelPlayer"),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center w-full h-96">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    ),
  }
);
import { triggerConfetti } from "@/lib/confetti";
import { useCreationContext } from "@/_context/CreationContext";
import { authedFetch } from "@/lib/authedFetch";
import { videoShareUrl } from "@/lib/shareVideo";
import { downloadVideoFile } from "@/lib/downloadVideo";

function VideoResultContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const videoId = searchParams.get("videoId");
  const { resetFormData } = useCreationContext();
  const [videoData, setVideoData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareOrigin, setShareOrigin] = useState("");

  useEffect(() => {
    setShareOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    if (!videoId) {
      setLoading(false);
      return;
    }

    const fetchVideo = async () => {
      try {
        const resp = await authedFetch(`/api/v1/videos/${videoId}`);
        if (resp.ok) {
          const data = await resp.json();
          setVideoData(data);
          if (data?.status === "completed") {
            triggerConfetti();
            resetFormData();
          }
        }
      } catch (err) {
        console.error("Error fetching video:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchVideo();
  }, [videoId]);

  const displayTitle =
    videoData?.title && videoData?.title !== "w" && videoData?.title !== "W"
      ? videoData.title
      : videoData?.topic || "Untitled Short";

  const shareUrl = videoShareUrl(videoId, shareOrigin);
  const canShare = videoData?.status === "completed" && !!videoData?.downloadUrl;

  const handleCopyLink = async () => {
    if (!canShare) return;
    try {
      await navigator.clipboard.writeText(videoShareUrl(videoId, window.location.origin));
      setLinkCopied(true);
      toast.success("Link copied!");
      setTimeout(() => setLinkCopied(false), 3000);
    } catch {
      toast.error("Could not copy the link. Select and copy it manually.");
    }
  };

  const handleDownload = async () => {
    if (!canShare || !videoId || downloading) return;
    setDownloading(true);
    try {
      await downloadVideoFile(videoId, displayTitle);
    } catch (err) {
      toast.error(err.message || "Failed to download video");
    } finally {
      setDownloading(false);
    }
  };

  const captionPosition = videoData?.caption?.position || "bottom";
  const captionPositionLabel =
    captionPosition.charAt(0).toUpperCase() + captionPosition.slice(1);

  return (
    <div className="bg-background text-foreground min-h-screen w-full">
      {/* <header className="border-b flex px-6 md:px-12 py-5 justify-between items-center bg-card">
        <Link href="/" className="font-semibold text-xl tracking-tight">
          ReelForge
        </Link>
        <nav className="flex items-center gap-4 md:gap-6">
          <Link
            href="/my-videos"
            className="font-medium transition-colors text-muted-foreground text-sm hover:text-foreground"
          >
            My videos
          </Link>
          <Button
            className="bg-primary text-primary-foreground hover:bg-primary/90"
            onClick={() => {
              resetFormData();
              router.push("/script-step");
            }}
          >
            Create another
          </Button>
        </nav>
      </header> */}

      <main className="grid mx-auto p-6 md:p-12 gap-8 lg:gap-12 grid-cols-1 lg:grid-cols-2 max-w-7xl">
        {/* Left Side: Remotion Video Player */}
        <section className="flex flex-col items-center justify-center">
          {videoData ? (
            <ReelPlayer videoData={videoData} />
          ) : loading ? (
            <div className="flex flex-col items-center justify-center h-96">
              <Loader2 className="size-8 animate-spin text-primary" />
            </div>
          ) : (
            <div className="shadow-lg rounded-xl bg-foreground relative w-72 sm:w-80 aspect-[9/16] overflow-hidden flex items-center justify-center text-center p-6 text-card">
              <p>Video ready to play</p>
            </div>
          )}
        </section>

        {/* Right Side: Details & Actions */}
        <section className="flex flex-col gap-6">
          <Card className="shadow-sm rounded-xl bg-card border p-6 md:p-8">
            <div className="flex justify-between items-start gap-4">
              <div>
                <h1 className="font-semibold text-2xl md:text-3xl tracking-tight !mb-0">
                  Your Short is ready
                </h1>
                <p className="text-muted-foreground mt-2 !mt-1">
                  {displayTitle}
                </p>
              </div>
              <Badge className="bg-accent text-accent-foreground">
                Ready
              </Badge>
            </div>

            <div className="flex mt-8 flex-col gap-3">
              <Button
                className="bg-primary text-primary-foreground w-full hover:bg-primary/90"
                disabled={!canShare || downloading}
                onClick={handleDownload}
              >
                {downloading ? (
                  <Loader2 className="mr-2 size-4 animate-spin" />
                ) : (
                  <Download className="mr-2 size-4" />
                )}
                {downloading ? "Downloading..." : "Download MP4"}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                disabled={!canShare}
                onClick={handleCopyLink}
              >
                <LinkIcon className="mr-2 size-4" />
                Copy link
              </Button>
              <Button
                variant="ghost"
                className="w-full"
                onClick={() => {
                  resetFormData();
                  router.push("/script-step");
                }}
              >
                Create another
              </Button>
              <button
                type="button"
                className="font-medium transition-colors text-primary text-sm inline-flex mt-2 justify-center items-center gap-2 hover:text-primary/80"
                onClick={() => {
                  resetFormData();
                  router.push("/script-step");
                }}
              >
                <Pencil className="size-4" />
                Edit and regenerate text
              </button>
            </div>
          </Card>

          <Card className="shadow-sm rounded-xl bg-card border p-6 md:p-8">
            <h2 className="font-semibold text-lg !mb-0">Video details</h2>
            <div className="flex mt-5 flex-col divide-y divide-border">
              {/* <div className="text-sm flex py-3.5 justify-between items-center">
                <span className="text-muted-foreground">Script</span>
                <span className="font-medium max-w-[200px] truncate">
                  {videoData?.script?.substring(0, 40) || "Option A"} ·{" "}
                  {videoData?.script?.split(/\s+/).length || 86} words
                </span>
              </div> */}
              <div className="text-sm flex py-3.5 justify-between items-center">
                <span className="text-muted-foreground">Voice</span>
                <span className="font-medium">
                  {videoData?.voice || "—"}
                </span>
              </div>
              <div className="text-sm flex py-3.5 justify-between items-center">
                <span className="text-muted-foreground">Captions</span>
                <span className="font-medium">
                  {videoData?.caption?.name || "Default"} · {captionPositionLabel}
                </span>
              </div>
              <div className="text-sm flex py-3.5 justify-between items-center">
                <span className="text-muted-foreground">Theme</span>
                <span className="font-medium">
                  {videoData?.videoStyle || "—"}
                </span>
              </div>
            </div>

            <div className="border-t border-border mt-6 pt-6">
              <label htmlFor="share-link" className="font-medium text-sm">
                Share link
              </label>
              <div className="flex mt-3 gap-2">
                <Input
                  id="share-link"
                  readOnly
                  value={canShare ? shareUrl : "Available when your video is ready"}
                  className="font-mono text-xs"
                />
                <Button
                  variant="outline"
                  className="shrink-0"
                  onClick={handleCopyLink}
                  disabled={!canShare}
                >
                  Copy
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Anyone with this link can watch your video.</p>
            </div>
          </Card>
        </section>
      </main>

      {/* Toast Notification */}
      {linkCopied && (
        <div className="shadow-lg rounded-lg bg-popover text-popover-foreground text-sm border fixed right-8 bottom-8 px-4 py-3 flex items-center gap-3 z-50 animate-in fade-in slide-in-from-bottom-4">
          <Check className="text-primary size-4" />
          Link copied
        </div>
      )}
    </div>
  );
}

export default function VideoResult() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      }
    >
      <VideoResultContent />
    </Suspense>
  );
}
