"use client";
import React, { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Loader2Icon,
  Sparkles,
  TriangleAlert,
} from "lucide-react";
import { StepNav } from "@/components/creation/StepNav";
import LivePreview from "@/components/creation/LivePreview";
import { useCreationContext } from "@/_context/CreationContext";
import axios from "axios";
import { useAuthContext } from "@/app/provider";
import { hasVideoCredit } from "@/lib/creditPolicy";
import CreditNotice from "@/components/creation/CreditNotice";
import toast from "react-hot-toast";
import { getAuthHeader } from "@/lib/authedFetch";
import {
  MAX_TITLE_CHARACTERS,
  MAX_TOPIC_CHARACTERS,
} from "@/lib/scriptInputLimits";

const genres = [
  "Mystery",
  "Motivation",
  "Facts",
  "Story",
  "Tech",
  "History",
  "Science",
];

export default function ScriptStep() {
  const router = useRouter();
  const { credits, refreshCredits } = useAuthContext();
  const { formData, updateFormData } = useCreationContext();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const scriptCardRefs = useRef([]);
  const [isTitleManual, setIsTitleManual] = useState(
    Boolean(
      formData.title &&
      formData.title !== "w" &&
      formData.title !== "W" &&
      formData.title !== formData.topic
    )
  );

  const handleTitleChange = (e) => {
    const val = e.target.value;
    setIsTitleManual(true);
    updateFormData("title", val);
  };

  const handleTopicChange = (e) => {
    const val = e.target.value;
    updateFormData("topic", val);
    if (!isTitleManual) {
      updateFormData("title", val);
    }
  };

  const canGenerate = Boolean(
    formData.title?.trim() &&
      formData.topic?.trim() &&
      formData.theme?.trim() &&
      formData.title.length <= MAX_TITLE_CHARACTERS &&
      formData.topic.length <= MAX_TOPIC_CHARACTERS
  );

  const selectedLanguage = formData.language || "english";

  const LANGUAGES = [
    { id: "english",  label: "English",  flag: "🇬🇧", hint: "Scripts in English" },
    { id: "hindi",    label: "Hindi",    flag: "🇮🇳", hint: "Hinglish (Roman script, Hindi voice)" },
    { id: "marathi",  label: "Marathi",  flag: "🇮🇳", hint: "Marathlish (Roman script, Marathi voice)" },
  ];

  const handleGenerateScripts = async () => {
    if (loading || !canGenerate || !hasVideoCredit(credits)) return;
    const finalTopic = formData.topic?.trim() || formData.title?.trim();
    const finalTheme = formData.theme?.trim() || "Facts";

    if (!finalTopic && !finalTheme) {
      toast.error("Please enter a title, topic, or select a genre!");
      return;
    }

    if (!formData.title?.trim() || formData.title.trim() === "w" || formData.title.trim() === "W") {
      updateFormData("title", finalTopic || "Untitled Short");
    }

    setLoading(true);
    setErrorMsg("");

    try {
      const result = await axios.post(
        "/api/v1/scripts",
        {
          topic: finalTopic,
          title: formData.title?.trim() || finalTopic,
          theme: finalTheme,
          language: formData.language || "english",
        },
        { headers: await getAuthHeader() },
      );

      const generated = result.data?.scripts;

      if (
        !Array.isArray(generated) ||
        generated.length < 1 ||
        generated.some((item) => !item?.content?.trim())
      ) {
        throw new Error("Could not generate scripts for this angle. Try again.");
      }

      updateFormData("scripts", generated);
      updateFormData("script", generated[0].content);
      updateFormData("selectedScriptIndex", 0);
      toast.success("Scripts generated! Choose your preferred option.");
    } catch (err) {
      console.error("Error generating script:", err);
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        "We couldn't generate that angle. Try again.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      void refreshCredits();
      setLoading(false);
    }
  };

  const handleSelectScript = (content, index) => {
    updateFormData("script", content);
    updateFormData("selectedScriptIndex", index);
  };

  const handleContinue = () => {
    const resolvedTitle =
      formData.title?.trim() && formData.title.trim() !== "w" && formData.title.trim() !== "W"
        ? formData.title.trim()
        : formData.topic?.trim() || "Untitled Short";

    if (
      resolvedTitle.length > MAX_TITLE_CHARACTERS ||
      formData.topic?.length > MAX_TOPIC_CHARACTERS
    ) {
      toast.error("Shorten the title or topic before continuing.");
      return;
    }
    if (!formData.script) {
      toast.error("Please select or enter a script before continuing");
      return;
    }
    if (!formData.title?.trim() || formData.title.trim() === "w" || formData.title.trim() === "W") {
      updateFormData("title", formData.topic?.trim() || "Untitled Short");
    }
    router.push("/voice-step");
  };

  const handleScriptKeyDown = (event, index) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleSelectScript(formData.scripts[index].content, index);
      return;
    }

    let nextIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % formData.scripts.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + formData.scripts.length) % formData.scripts.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = formData.scripts.length - 1;
    }

    if (nextIndex !== undefined) {
      event.preventDefault();
      handleSelectScript(formData.scripts[nextIndex].content, nextIndex);
      scriptCardRefs.current[nextIndex]?.focus();
    }
  };

  const titleLength = formData.title?.length ?? 0;
  const topicLength = formData.topic?.length ?? 0;
  const titleTooLong = titleLength > MAX_TITLE_CHARACTERS;
  const topicTooLong = topicLength > MAX_TOPIC_CHARACTERS;

  return (
    <div className="bg-background text-foreground flex flex-col">
      <StepNav currentStep={1} />

      <main className="grid py-2 flex-1 gap-8 lg:gap-10 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] max-w-7xl w-full">
        <section className="rounded-xl bg-card border border-border flex p-6 md:p-8 flex-col min-w-0 shadow-none">
          <div className="flex flex-col flex-1 gap-6">
            {/* Video Title */}
            <div className="flex flex-col gap-2">
              <label htmlFor="script-video-title" className="font-semibold text-lg text-foreground tracking-tight">
                Video Title
              </label>
              <input
                id="script-video-title"
                type="text"
                value={
                  formData.title || ""
                }
                onChange={handleTitleChange}
                aria-invalid={titleTooLong}
                aria-describedby={`script-title-count${titleTooLong ? " script-title-error" : ""}`}
                placeholder="e.g. Why Songs Get Stuck in Your Head"
                className="rounded-xl bg-background/50 text-foreground text-base border border-input outline-none px-4 py-2.5 focus-visible:ring-2 focus-visible:ring-ring"
              />
              <span className="text-muted-foreground text-xs">
                This title will identify your video in your library and player.
              </span>
              <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                <span
                  id="script-title-count"
                  className={`text-xs ${titleTooLong ? "text-destructive" : titleLength >= MAX_TITLE_CHARACTERS * 0.9 ? "text-primary" : "text-muted-foreground"}`}
                  aria-live="polite"
                >
                  {titleLength}/{MAX_TITLE_CHARACTERS} characters
                </span>
                {titleTooLong && (
                  <span id="script-title-error" className="text-xs text-destructive" role="alert">
                    Video title must be {MAX_TITLE_CHARACTERS} characters or fewer.
                  </span>
                )}
              </div>
            </div>

            {/* Input prompt */}
            <div className="flex flex-col gap-2">
              <h1 className="font-semibold text-2xl tracking-tight !mb-0">
                What should this Short be about?
              </h1>
              <label htmlFor="script-topic" className="sr-only">
                Topic
              </label>
              <textarea
                id="script-topic"
                value={formData.topic || ""}
                onChange={handleTopicChange}
                aria-invalid={topicTooLong}
                aria-describedby={`script-topic-count${topicTooLong ? " script-topic-error" : ""}`}
                placeholder="e.g. Why do some songs get stuck in your head?"
                className="resize-none rounded-xl bg-background/50 text-foreground text-base border border-input outline-none p-4 min-h-28 focus-visible:ring-2 focus-visible:ring-ring"
              />
              <span className="text-muted-foreground text-sm">
                Be specific or stay broad — we’ll find the angle.
              </span>
              <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                <span
                  id="script-topic-count"
                  className={`text-xs ${topicTooLong ? "text-destructive" : topicLength >= MAX_TOPIC_CHARACTERS * 0.9 ? "text-primary" : "text-muted-foreground"}`}
                  aria-live="polite"
                >
                  {topicLength}/{MAX_TOPIC_CHARACTERS} characters
                </span>
                {topicTooLong && (
                  <span id="script-topic-error" className="text-xs text-destructive" role="alert">
                    Topic must be {MAX_TOPIC_CHARACTERS} characters or fewer.
                  </span>
                )}
              </div>
            </div>

            {/* Genre tags */}
            <div className="flex flex-col gap-3">
              <span className="font-medium text-sm">Choose a genre</span>
              <div className="flex flex-wrap gap-2">
                {genres.map((genre) => (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => updateFormData("theme", genre)}
                    aria-pressed={formData.theme === genre}
                    className="studio-chip"
                  >
                    {genre}
                  </button>
                ))}
              </div>
            </div>

            {/* Language Selector */}
            <div className="flex flex-col gap-3">
              <span className="font-medium text-sm">Script language</span>
              <div className="flex flex-wrap gap-2">
                {LANGUAGES.map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => {
                      updateFormData("language", lang.id);
                      // Clear existing scripts when language changes so the user
                      // always gets fresh scripts in the chosen language.
                      updateFormData("scripts", []);
                      updateFormData("script", "");
                      updateFormData("selectedScriptIndex", null);
                    }}
                    title={lang.hint}
                    aria-pressed={selectedLanguage === lang.id}
                    className="studio-chip inline-flex items-center gap-1.5"
                  >
                    <span>{lang.flag}</span>
                    {lang.label}
                  </button>
                ))}
              </div>
              {selectedLanguage !== "english" && (
                <p className="text-muted-foreground text-xs">
                  Write your topic in English — the AI will generate a{" "}
                  <strong>{selectedLanguage === "hindi" ? "Hinglish" : "Marathlish"}</strong> voiceover script,
                  and the voice will speak in{" "}
                  <strong>{selectedLanguage === "hindi" ? "Hindi" : "Marathi"}</strong>.
                  Captions will appear in Devanagari (देवनागरी).
                </p>
              )}
            </div>

            <CreditNotice />

            {/* Generate Script Action */}
            <div className="flex items-center gap-4">
              <button
                type="button"
                disabled={loading || !canGenerate || !hasVideoCredit(credits)}
                onClick={handleGenerateScripts}
                className="font-semibold rounded-md bg-primary text-primary-foreground text-sm inline-flex px-5 items-center gap-2 h-10 hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <Loader2Icon className="size-4 animate-spin" />
                ) : (
                  <Sparkles className="size-4" />
                )}
                {loading ? "Generating..." : "Generate scripts"}
              </button>
            </div>

            {/* Error Message if any */}
            {errorMsg && (
              <div className="rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/40 flex px-3 py-2 items-center gap-2">
                <TriangleAlert className="size-4" />
                {errorMsg}
              </div>
            )}

            {/* Generated Scripts Display */}
            {formData.scripts?.length > 0 && (
              <div
                className="grid gap-4 grid-cols-1 md:grid-cols-2 mt-2"
                role="radiogroup"
                aria-label="Choose a voiceover script"
              >
                {formData.scripts.map((item, index) => {
                  const isSelected = formData.selectedScriptIndex === index;
                  const wordCount = item.content.split(/\s+/).filter(Boolean).length;
                  const estSeconds = Math.round(wordCount / 2.5);

                  return (
                    <article
                      key={index}
                      ref={(element) => {
                        scriptCardRefs.current[index] = element;
                      }}
                      role="radio"
                      aria-checked={isSelected}
                      tabIndex={isSelected || formData.selectedScriptIndex == null && index === 0 ? 0 : -1}
                      onClick={() => handleSelectScript(item.content, index)}
                      onKeyDown={(event) => handleScriptKeyDown(event, index)}
                      className={`relative w-full cursor-pointer text-left p-4 pr-11 rounded-xl border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${
                        isSelected
                          ? "border-primary bg-primary/10 shadow-sm"
                          : "border-border bg-background/40 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-muted/70 hover:shadow-sm"
                      }`}
                    >
                      {isSelected && (
                        <CheckCircle2
                          aria-hidden="true"
                          className="absolute right-4 top-4 size-4 text-primary"
                        />
                      )}
                      <div className="flex mb-3 justify-between items-center gap-2">
                        <span className="font-semibold rounded-md bg-primary/10 text-primary text-xs px-2 py-1">
                          {index === 0 ? "Curiosity hook" : "Surprising fact"}
                        </span>
                        <span className="text-muted-foreground text-xs">
                          {wordCount} words · ~{estSeconds} sec
                        </span>
                      </div>
                      <p className="text-sm leading-6 mb-5 text-foreground/90 whitespace-pre-wrap">
                        {item.content}
                      </p>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Navigation Bar */}
          <div className="flex mt-8 justify-between items-center pt-4 border-t border-border">
            <button
              type="button"
              className="font-medium rounded-md bg-card text-foreground text-sm border border-border inline-flex px-4 items-center gap-2 h-10 hover:bg-accent"
              onClick={() => router.push("/my-videos")}
            >
              Back
            </button>
            <button
              type="button"
              className="font-semibold rounded-md bg-primary text-primary-foreground text-sm inline-flex px-5 items-center gap-2 h-10 hover:bg-primary/90"
              onClick={handleContinue}
            >
              Continue
              <ArrowRight className="size-4" />
            </button>
          </div>
        </section>

        <LivePreview step={1} />
      </main>
    </div>
  );
}

