"use client";
import React, { useCallback, useState } from "react";
import { LoaderCircle } from "lucide-react";
import RemotionPlayer from "./RemotionPlayer";

/**
 * Playback entry point for a finished reel.
 *
 * Once the Inngest pipeline has rendered the MP4 (videoData.downloadUrl), we
 * play that file directly instead of re-composing every scene in the browser.
 * The MP4 already contains the audio, images and captions baked at render time,
 * so first playback starts instantly and stays perfectly in sync — the earlier
 * stutter came from the Remotion Player fetching/decoding assets on demand.
 *
 * The interactive Remotion Player is retained for the editing/preview path,
 * i.e. whenever no rendered MP4 exists yet.
 */
function ReelPlayer({ videoData }) {
  const downloadUrl = videoData?.downloadUrl;
  const poster =
    Array.isArray(videoData?.images) && videoData.images.length > 0
      ? videoData.images[0]
      : undefined;
  const [buffering, setBuffering] = useState(true);

  const handleReady = useCallback(() => setBuffering(false), []);
  const handleWaiting = useCallback(() => setBuffering(true), []);

  if (downloadUrl) {
    return (
      <div className="flex flex-col items-center gap-4">
        <div className="shadow-lg rounded-xl bg-foreground relative w-full max-w-[400px] md:max-w-none md:w-[25vw] aspect-[9/16] overflow-hidden border border-border">
          <video
            src={downloadUrl}
            poster={poster}
            controls
            playsInline
            preload="auto"
            className="bg-black w-full h-full object-cover"
            onLoadedData={handleReady}
            onCanPlay={handleReady}
            onPlaying={handleReady}
            onWaiting={handleWaiting}
            onStalled={handleWaiting}
            onError={handleReady}
          />
          {buffering && (
            <div className="pointer-events-none flex absolute inset-0 justify-center items-center bg-black/40">
              <LoaderCircle className="size-8 animate-spin text-primary" />
            </div>
          )}
        </div>
        <div className="text-muted-foreground text-xs">9:16 preview</div>
      </div>
    );
  }

  return <RemotionPlayer videoData={videoData} />;
}

export default ReelPlayer;
