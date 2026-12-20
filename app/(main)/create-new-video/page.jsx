"use client";
import React, { useState } from "react";
import Topic from "./_components/Topic";
import VideoStyle from "./_components/VideoStyle";
import Voice from "./_components/Voice";
import Captions from "./_components/Captions";
import { Button } from "@/components/ui/button";
import { ArrowRight, Loader2Icon, WandSparkles } from "lucide-react";
import Preview from "./_components/Preview";
import { useCreationContext } from "@/_context/CreationContext";
import toast from "react-hot-toast";
import { useRouter } from "next/navigation";
import { authedFetch } from "@/lib/authedFetch";

import { useAuthContext } from "@/app/provider";
import { hasVideoCredit } from "@/lib/creditPolicy";
import CreditNotice from "@/components/creation/CreditNotice";
import {
  MAX_TITLE_CHARACTERS,
  MAX_TOPIC_CHARACTERS,
} from "@/lib/scriptInputLimits";

const STEPS = ["Content", "Style", "Theme & Voice", "Review"];

function CreateNewVideo() {
  const [formData, setFormData] = useState();
  const { resetFormData } = useCreationContext();
  const [loading, setLoading] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const router = useRouter();
  const { credits, refreshCredits } = useAuthContext();

  const onHandleInputChange = (fieldName, fieldValue) => {
    setFormData((prev) => ({
      ...prev,
      [fieldName]: fieldValue,
    }));
  };

  const getStepCompletion = () => {
    let completed = 0;
    if (formData?.title && formData?.topic && formData?.script) completed++;
    if (formData?.videoStyle) completed++;
    if (formData?.voice && formData?.caption) completed++;
    if (completed === 3) completed++; // review is ready
    return completed;
  };

  const completedSteps = getStepCompletion();

  const GenerateVideo = async () => {
    if (loading || !hasVideoCredit(credits)) return;
    if (!formData?.title) {
      toast.error("Please enter a project title");
      return;
    }
    if (!formData?.topic) {
      toast.error("Please select a theme or enter a topic");
      return;
    }
    if (!formData?.script) {
      toast.error("Please generate and select a script");
      return;
    }
    if (
      formData.title.length > MAX_TITLE_CHARACTERS ||
      formData.topic.length > MAX_TOPIC_CHARACTERS
    ) {
      toast.error("Shorten the title or topic before creating the video.");
      return;
    }
    if (!formData?.videoStyle) {
      toast.error("Please select a visual style");
      return;
    }
    if (!formData?.voice) {
      toast.error("Please select a voice narrator");
      return;
    }
    if (!formData?.caption) {
      toast.error("Please select a caption style");
      return;
    }
    setLoading(true);
    try {
      const resp = await authedFetch("/api/v1/videos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          topic: formData.topic,
          script: formData.script,
          videoStyle: formData.videoStyle,
          caption: formData.caption,
          voice: formData.voice,
          language: formData.language || "english",
        }),
      });

      if (!resp.ok) {
        const err = await resp.json();
        toast.error(err?.error ?? "Failed to create video");
        return;
      }

      const result = await resp.json();
      console.log("Video created:", result);
      toast.success("Video generation started!");
      setFormData(undefined);
      resetFormData();
      router.push("/dashboard");
    } catch (error) {
      toast.error(error.message || "Failed to create video");
    } finally {
      setLoading(false);
      void refreshCredits();
    }
  };

  return (
    <div className="bg-background text-foreground flex flex-col min-h-[760px]">
      <CreditNotice />
      {/* Step Progress Nav */}
      <nav
        aria-label="Create flow steps"
        className="border-b border-b-border flex px-8 py-6 justify-center items-center"
      >
        <ol className="flex justify-between items-center w-full max-w-3xl">
          {STEPS.map((step, i) => (
            <React.Fragment key={step}>
              <li
                className={`font-medium text-sm flex items-center gap-2 cursor-pointer ${
                  i <= completedSteps
                    ? i === activeStep
                      ? "font-semibold text-primary"
                      : "text-primary"
                    : "text-muted-foreground"
                }`}
                onClick={() => setActiveStep(i)}
              >
                <span
                  className={`rounded-full flex justify-center items-center size-7 text-xs font-semibold ${
                    i < completedSteps
                      ? "bg-primary text-primary-foreground"
                      : i === completedSteps
                      ? "bg-primary text-primary-foreground"
                      : "border border-border"
                  }`}
                >
                  {i < completedSteps ? "✓" : i + 1}
                </span>
                <span className="hidden sm:inline">{step}</span>
              </li>
              {i < STEPS.length - 1 && (
                <li
                  className={`mx-3 flex-1 h-px ${
                    i < completedSteps ? "bg-primary" : "bg-border"
                  }`}
                />
              )}
            </React.Fragment>
          ))}
        </ol>
      </nav>

      {/* Main Content */}
      <main className="grid px-4 md:px-10 py-8 flex-1 gap-10 grid-cols-1 md:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-xl bg-card border border-border flex p-6 flex-col min-w-0">
          {/* Step Content */}
          <div className="flex flex-col flex-1 gap-6">
            {/* Step 1: Content Strategy */}
            <div className="bg-background/40 rounded-xl border border-border p-6">
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 !mb-4">
                <span className="bg-primary/10 text-primary w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold">
                  1
                </span>
                Content Strategy
              </h3>
              <div className="pl-10 space-y-6">
                <Topic onHandleInputChange={onHandleInputChange} />
              </div>
            </div>

            {/* Step 2: Visual Style */}
            <div className="bg-background/40 rounded-xl border border-border p-6">
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 !mb-4">
                <span className="bg-primary/10 text-primary w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold">
                  2
                </span>
                Visual Style
              </h3>
              <div className="pl-10">
                <VideoStyle onHandleInputChange={onHandleInputChange} />
              </div>
            </div>

            {/* Step 3: Audio & Captions */}
            <div className="bg-background/40 rounded-xl border border-border p-6">
              <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 !mb-4">
                <span className="bg-primary/10 text-primary w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold">
                  3
                </span>
                Audio & Captions
              </h3>
              <div className="pl-10 space-y-8">
                <Voice onHandleInputChange={onHandleInputChange} />
                <div className="border-t border-border/40 my-4"></div>
                <Captions onHandleInputChange={onHandleInputChange} />
              </div>
            </div>
          </div>

          {/* Generate Button */}
          <div className="mt-8 flex justify-end">
            <Button
              size="lg"
              className="w-full md:w-auto px-8 h-12 text-base shadow-none gap-2"
              disabled={
                loading ||
                !hasVideoCredit(credits) ||
                (formData?.title?.length ?? 0) > MAX_TITLE_CHARACTERS ||
                (formData?.topic?.length ?? 0) > MAX_TOPIC_CHARACTERS
              }
              onClick={GenerateVideo}
            >
              {loading ? (
                <Loader2Icon className="animate-spin" />
              ) : (
                <WandSparkles />
              )}
              Generate Video
              {!loading && <ArrowRight className="size-4" />}
            </Button>
          </div>
        </section>

        {/* Preview Panel */}
        <div className="hidden md:block">
          <div className="sticky top-6">
            <Preview formData={formData} />
            <div className="text-muted-foreground text-xs text-center mt-4">
              9:16 preview
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default CreateNewVideo;
