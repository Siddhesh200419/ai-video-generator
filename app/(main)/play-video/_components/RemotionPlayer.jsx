"use client";
import React, { useCallback, useMemo } from "react";
import { Player } from "@remotion/player";
import { LoaderCircle } from "lucide-react";
import RemotionComposition from "@/app/_components/RemotionComposition";

const FPS = 30;

function RemotionPlayer({ videoData }) {
  // Duration is derived from the captions once. Previously the composition
  // pushed it back up through setState on every mount, which changed
  // `durationInFrames` and forced the Player to re-initialise mid-playback.
  const durationInFrames = useMemo(() => {
    const captions = videoData?.captionJson;
    const lastEnd =
      Array.isArray(captions) && captions.length > 0
        ? captions[captions.length - 1]?.end
        : null;
    return lastEnd && lastEnd > 0 ? Math.max(1, Math.round(lastEnd * FPS)) : 300;
  }, [videoData?.captionJson]);

  // Keep the inputProps identity stable between renders so the Player does not
  // remount the composition tree while the parent re-renders.
  const inputProps = useMemo(() => ({ videoData }), [videoData]);

  const renderLoading = useCallback(
    () => (
      <div className="flex absolute inset-0 justify-center items-center bg-black">
        <LoaderCircle className="size-8 animate-spin text-primary" />
      </div>
    ),
    []
  );

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="shadow-lg rounded-xl bg-foreground relative w-full max-w-[400px] md:max-w-none md:w-[25vw] aspect-[9/16] overflow-hidden border border-border">
        <Player
          component={RemotionComposition}
          durationInFrames={durationInFrames}
          compositionWidth={720}
          compositionHeight={1280}
          fps={FPS}
          controls
          style={{
            width: "100%",
            height: "100%",
          }}
          inputProps={inputProps}
          renderLoading={renderLoading}
        />
      </div>
      <div className="text-muted-foreground text-xs">9:16 preview</div>
    </div>
  );
}

export default RemotionPlayer;
