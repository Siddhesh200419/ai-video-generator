import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  ArrowLeft,
  Check,
  Download,
  Link as LinkIcon,
  Loader2Icon,
  Pencil,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { videoShareUrl } from "@/lib/shareVideo";
import { downloadVideoFile } from "@/lib/downloadVideo";

function VideoInfo({ videoData, onDelete, deleting }) {
  const isReady = !!videoData?.downloadUrl;
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [shareOrigin, setShareOrigin] = useState("");
  const shareUrl = videoShareUrl(videoData?.id, shareOrigin);
  useEffect(() => {
    setShareOrigin(window.location.origin);
  }, []);

  const displayTitle =
    videoData?.title && videoData?.title !== "w" && videoData?.title !== "W"
      ? videoData.title
      : videoData?.topic || "Untitled Short";

  const onDownload = async () => {
    if (!isReady || !videoData?.id || downloading) return;
    setDownloading(true);
    try {
      await downloadVideoFile(videoData.id, displayTitle);
    } catch (err) {
      toast.error(err.message || "Failed to download video");
    } finally {
      setDownloading(false);
    }
  };

  const onCopyLink = async () => {
    if (!videoData?.downloadUrl || !videoData?.id) return;
    try {
      await navigator.clipboard.writeText(videoShareUrl(videoData.id, window.location.origin));
      setCopied(true);
      toast.success("Link copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the link. Select and copy it manually.");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Main Action Card */}
      <Card className="shadow-sm rounded-xl bg-card border p-8">
        <div className="flex justify-between items-start gap-4">
          <div>
            <h1 className="font-semibold text-3xl tracking-tight !mb-0">
              {isReady ? "Your Short is ready" : "Rendering..."}
            </h1>
            <p className="text-muted-foreground mt-2 !mt-2">
              {displayTitle}
            </p>
          </div>
          <Badge
            className={
              isReady
                ? "bg-accent text-accent-foreground"
                : "bg-accent text-accent-foreground"
            }
          >
            {isReady ? "Ready" : "Rendering"}
          </Badge>
        </div>
        <div className="flex mt-8 flex-col gap-3">
          <Button
            className="bg-primary text-primary-foreground w-full hover:bg-primary/90 gap-2"
            disabled={!isReady || downloading}
            onClick={onDownload}
          >
            {!isReady || downloading ? (
              <Loader2Icon className="animate-spin size-4" />
            ) : (
              <Download className="size-4" />
            )}
            {!isReady ? "Rendering..." : downloading ? "Downloading..." : "Download MP4"}
          </Button>
          {isReady && (
            <>
              <Button
                variant="outline"
                className="w-full gap-2"
                onClick={onCopyLink}
              >
                {copied ? (
                  <Check className="size-4" />
                ) : (
                  <LinkIcon className="size-4" />
                )}
                {copied ? "Copied!" : "Copy link"}
              </Button>
              <Link href="/create-new-video" className="w-full">
                <Button variant="ghost" className="w-full">
                  Create another
                </Button>
              </Link>
              <Link
                href="/create-new-video"
                className="font-medium text-primary text-sm inline-flex mt-2 justify-center items-center gap-2 hover:text-primary/80 transition-colors"
              >
                <Pencil className="size-4" />
                Edit and regenerate
              </Link>
            </>
          )}
        </div>

        {onDelete && (
          <div className="border-t mt-6 pt-6">
            {confirmingDelete ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-muted-foreground text-sm">
                  Delete this video permanently?
                </span>
                <Button
                  variant="destructive"
                  size="sm"
                  className="gap-2"
                  disabled={deleting}
                  onClick={onDelete}
                >
                  {deleting ? (
                    <Loader2Icon className="animate-spin size-4" />
                  ) : (
                    <Trash2 className="size-4" />
                  )}
                  Delete
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={deleting}
                  onClick={() => setConfirmingDelete(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                className="w-full gap-2 text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={() => setConfirmingDelete(true)}
              >
                <Trash2 className="size-4" />
                Delete video
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* Video Details Card */}
      <Card className="shadow-sm rounded-xl bg-card border p-8">
        <h2 className="font-semibold text-lg !mb-0">Video details</h2>
        <div className="flex mt-5 flex-col">
          <div className="text-sm border-b flex py-4 justify-between items-center">
            <span className="text-muted-foreground">Title</span>
            <span className="font-medium">{videoData?.title}</span>
          </div>
          {/* <div className="text-sm border-b flex py-4 justify-between items-center">
            <span className="text-muted-foreground">Script</span>
            <span className="font-medium max-w-[200px] truncate">
              {videoData?.script?.substring(0, 50)}...
            </span>
          </div> */}
          <div className="text-sm border-b flex py-4 justify-between items-center">
            <span className="text-muted-foreground">Style</span>
            <span className="font-medium">{videoData?.videoStyle}</span>
          </div>
          <div className="text-sm border-b flex py-4 justify-between items-center">
            <span className="text-muted-foreground">Language</span>
            <span className="font-medium">
              {videoData?.language === "hindi"
                ? "🇮🇳 Hindi"
                : videoData?.language === "marathi"
                ? "🇮🇳 Marathi"
                : "🇬🇧 English"}
            </span>
          </div>
          <div className="text-sm flex py-4 justify-between items-center">
            <span className="text-muted-foreground">Voice</span>
            <span className="font-medium">{videoData?.voice || "Default"}</span>
          </div>
        </div>
        {isReady && videoData?.downloadUrl && (
          <div className="border-t mt-6 pt-6">
            <label htmlFor="share-link" className="font-medium text-sm">
              Share link
            </label>
            <div className="flex mt-3 gap-2">
              <Input
                id="share-link"
                readOnly
                value={shareUrl}
                className="font-mono text-xs"
              />
              <Button variant="outline" className="shrink-0" onClick={onCopyLink}>
                Copy
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">Anyone with this link can watch your video.</p>
          </div>
        )}
      </Card>

      {/* Back to Dashboard */}
      <Link
        href="/dashboard"
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground text-sm transition-colors"
      >
        <ArrowLeft className="size-4" />
        Back to My Videos
      </Link>
    </div>
  );
}

export default VideoInfo;
