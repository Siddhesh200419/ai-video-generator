"use client";
import React, { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { Check, Loader2, LoaderCircle, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import LivePreview from "@/components/creation/LivePreview";
import { Progress } from "@/components/ui/progress";
import { triggerConfetti } from "@/lib/confetti";
import { useCreationContext } from "@/_context/CreationContext";
import { PIPELINE_STEPS, getStepState } from "@/lib/videoProgress";
import { authedFetch } from "@/lib/authedFetch";

import { useAuthContext } from "@/app/provider";

function GenerationProgressContent() {
  const router = useRouter();
  const { refreshCredits } = useAuthContext();
  const searchParams = useSearchParams();
  const videoId = searchParams.get("videoId");
  const { resetFormData } = useCreationContext();
  const [videoData, setVideoData] = useState(null);
  const [hasError, setHasError] = useState(false);
  const finishedRef = useRef(false);

  // Mirror the real Inngest pipeline by polling the record it updates.
  useEffect(() => {
    if (!videoId) return;
    let interval;

    const checkStatus = async () => {
      // Don't poll while the tab is hidden — resume on the next visible tick.
      if (document.hidden) return;
      try {
        const resp = await authedFetch(`/api/v1/videos/${videoId}`);
        if (!resp.ok) return;
        const data = await resp.json();
        setVideoData(data);

        if (data.status === "completed") {
          if (finishedRef.current) return;
          finishedRef.current = true;
          clearInterval(interval);
          void refreshCredits();
          triggerConfetti();
          resetFormData();
          setTimeout(() => {
            router.push(`/video-result?videoId=${videoId}`);
          }, 1200);
        } else if (data.status === "failed") {
          void refreshCredits();
          setHasError(true);
          clearInterval(interval);
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    };

    checkStatus();
    interval = setInterval(checkStatus, 2500);
    return () => clearInterval(interval);
  }, [videoId, router, refreshCredits]);

  // Real progress reported by the pipeline (0-100).
  const percent = videoData?.progress ?? 0;
  const stepState = {
    currentStep: videoData?.currentStep,
    status: videoData?.status,
  };
  const currentStepLabel =
    PIPELINE_STEPS.find((s) => s.key === videoData?.currentStep)?.label ||
    "Queued";

  return (
    <div className="bg-background text-foreground min-h-screen w-full">
      <main className="px-6 md:px-12 py-10 min-h-screen">
        <div className="flex mx-auto flex-col gap-10 min-h-[700px] max-w-7xl">
          <section className="grid items-center flex-1 gap-12 lg:gap-20 grid-cols-1 lg:grid-cols-[1fr_auto]">
            <div className="flex flex-col gap-8 max-w-xl">
              <div className="flex flex-col gap-4">
                <Link
                  href="/my-videos"
                  className="font-medium uppercase text-primary text-sm tracking-[0.2em]"
                >
                  ReelForge
                </Link>
                <h1 className="font-semibold text-4xl md:text-5xl tracking-tight max-w-lg !mb-0">
                  Your Short is taking shape
                </h1>
                <p className="text-muted-foreground text-xl !mt-0">
                  A little cinematic magic is happening.
                </p>
              </div>

              <div className="flex flex-col gap-8">
                <div className="flex justify-between items-center">
                  <span className="font-medium text-muted-foreground text-sm">
                    Current stage
                  </span>
                  <span className="font-medium text-base">
                    {hasError ? "Failed" : currentStepLabel}
                  </span>
                </div>

                <div className="flex flex-col gap-6">
                  {PIPELINE_STEPS.map((step) => {
                    const state = getStepState(step.key, stepState);
                    const isComplete = state === "complete";
                    const isActive = state === "active";

                    return (
                      <div key={step.key} className="flex items-start gap-4">
                        <div
                          className={`rounded-full flex justify-center items-center shrink-0 size-8 ${
                            isComplete
                              ? "bg-primary text-primary-foreground"
                              : isActive
                                ? "bg-accent text-accent-foreground"
                                : "bg-background border-2 border-border"
                          }`}
                        >
                          {isComplete && <Check className="size-4" />}
                          {isActive && (
                            <LoaderCircle className="animate-spin size-4" />
                          )}
                        </div>
                        <div className="flex pt-1 flex-col gap-1">
                          <span
                            className={`font-medium ${
                              isComplete || isActive
                                ? ""
                                : "text-muted-foreground"
                            }`}
                          >
                            {step.label}
                          </span>
                          <span
                            className={`text-sm ${
                              isActive
                                ? "text-accent-foreground"
                                : "text-muted-foreground"
                            }`}
                          >
                            {isComplete
                              ? "Complete"
                              : isActive
                                ? step.activeLabel
                                : "Pending"}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Right 9:16 visual container */}
            <div className="flex flex-col items-center gap-6">
              <div className="w-72 sm:w-96">
                <LivePreview data={videoData} loading={!videoData} />
              </div>

              <div className="flex flex-col gap-4 w-72 sm:w-96">
                <Progress value={percent} className="bg-muted h-1.5" />
                <div className="flex justify-between items-center">
                  <span className="font-mono text-muted-foreground text-sm">
                    {percent}% complete
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.push("/my-videos")}
                  >
                    View my videos
                  </Button>
                </div>
              </div>
            </div>
          </section>

          {/* Stalled error display */}
          {hasError && (
            <section className="shadow-xs rounded-xl bg-card border border-destructive/30 flex px-6 py-5 justify-between items-center flex-wrap gap-4">
              <div className="flex items-center gap-4">
                <div className="rounded-lg bg-destructive/10 text-destructive flex justify-center items-center size-10">
                  <TriangleAlert className="size-5" />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-medium">Video generation failed</span>
                  <span className="text-muted-foreground text-sm">
                    An error occurred while assembling this short.
                  </span>
                </div>
              </div>
              <Button
                variant="outline"
                onClick={() => router.push("/review-step")}
              >
                Retry generation
              </Button>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

export default function GenerationProgress() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      }
    >
      <GenerationProgressContent />
    </Suspense>
  );
}
