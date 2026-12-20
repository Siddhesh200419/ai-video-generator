"use client";

import React, { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2Icon, SparklesIcon, CheckCircle2 } from "lucide-react";
import axios from "axios";
import { useAuthContext } from "@/app/provider";
import toast from "react-hot-toast";
import { getAuthHeader } from "@/lib/authedFetch";

import { hasVideoCredit } from "@/lib/creditPolicy";
import CreditNotice from "@/components/creation/CreditNotice";
import {
  MAX_TITLE_CHARACTERS,
  MAX_TOPIC_CHARACTERS,
} from "@/lib/scriptInputLimits";

const suggestions = [
  "Mystery",
  "Motivation",
  "Facts",
  "Story",
  "Tech",
  "History",
  "Science",
  "Kids Story",
  "Movie Stories",
  "AI Innovations",
  "Space Mysteries",
  "Horror Stories",
];

function Topic({ onHandleInputChange }) {
  const [selectTopic, setSelectedTopic] = useState("");
  const [customTopic, setCustomTopic] = useState("");
  const [title, setTitle] = useState("");
  const [selectedScriptIndex, setSelectedScriptIndex] = useState(null);
  const [scripts, setScripts] = useState([]);
  const [loading, setLoading] = useState(false);
  const scriptCardRefs = useRef([]);

  const { credits, refreshCredits } = useAuthContext();
  const scriptsRef = useRef(null);

  useEffect(() => {
    if (scripts.length === 0) return;
    scriptsRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }, [scripts]);

  // Build the topic that is saved and sent everywhere.
  const buildTopic = (theme, custom, ttl) => {
    const core = custom.trim() || ttl.trim();
    return theme && core ? `${theme}: ${core}` : core || theme;
  };

  const handleThemeClick = (theme) => {
    const nextTheme = selectTopic === theme ? "" : theme;

    setSelectedTopic(nextTheme);
    onHandleInputChange("topic", buildTopic(nextTheme, customTopic, title));
    onHandleInputChange("theme", nextTheme);
  };

  const handleCustomTopicChange = (value) => {
    setCustomTopic(value);
    onHandleInputChange("topic", buildTopic(selectTopic, value, title));
  };

  const handleTitleChange = (value) => {
    setTitle(value);
    onHandleInputChange("title", value);
    if (!customTopic) {
      onHandleInputChange("topic", buildTopic(selectTopic, "", value));
    }
  };

  const GenerateScript = async () => {
    // Prevent duplicate submissions.
    if (loading || !hasVideoCredit(credits)) return;

    if (title.length > MAX_TITLE_CHARACTERS || customTopic.length > MAX_TOPIC_CHARACTERS) {
      toast.error("Shorten the title or topic before generating scripts.");
      return;
    }

    const finalTopic = customTopic.trim() || title.trim();
    const finalTheme = selectTopic.trim();

    if (!finalTopic && !finalTheme) {
      toast.error("Please enter a title, a topic, or select a theme!");
      return;
    }

    setLoading(true);
    setSelectedScriptIndex(null);
    setScripts([]);

    // Clear the previously selected script.
    onHandleInputChange("script", undefined);

    try {
      const result = await axios.post(
        "/api/v1/scripts",
        {
          topic: finalTopic,
          theme: finalTheme,
        },
        { headers: await getAuthHeader() },
      );

      const generated = result.data?.scripts;

      // Validate the API response before displaying it.
      if (
        !Array.isArray(generated) ||
        generated.length !== 2 ||
        generated.some(
          (item) => typeof item?.content !== "string" || !item.content.trim(),
        )
      ) {
        throw new Error(
          "The AI did not return two valid scripts. Please try again.",
        );
      }

      setScripts(generated);
      toast.success("Two scripts generated! Choose your favorite below.");
    } catch (error) {
      console.error("Error generating scripts:", error);

      toast.error(
        error?.response?.data?.error ||
        error?.message ||
        "Failed to generate scripts. Please try again.",
      );
    } finally {
      void refreshCredits();
      setLoading(false);
    }
  };

  const handleSelectScript = (item, index) => {
    setSelectedScriptIndex(index);
    onHandleInputChange("script", item.content);
  };

  const handleScriptKeyDown = (event, index) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleSelectScript(scripts[index], index);
      return;
    }

    let nextIndex;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % scripts.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + scripts.length) % scripts.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = scripts.length - 1;
    }

    if (nextIndex !== undefined) {
      event.preventDefault();
      handleSelectScript(scripts[nextIndex], nextIndex);
      scriptCardRefs.current[nextIndex]?.focus();
    }
  };

  const titleTooLong = title.length > MAX_TITLE_CHARACTERS;
  const customTopicTooLong = customTopic.length > MAX_TOPIC_CHARACTERS;
  const savedTopicTooLong =
    buildTopic(selectTopic, customTopic, title).length > MAX_TOPIC_CHARACTERS;
  const topicTooLong = customTopicTooLong || savedTopicTooLong;

  return (
    <div className="space-y-6">
      {/* Video Title */}
      <div className="flex flex-col gap-2">
        <label htmlFor="legacy-video-title" className="font-semibold text-lg text-foreground tracking-tight">
          Video Title
        </label>
        <Input
          id="legacy-video-title"
          className="mt-1 rounded-lg bg-card text-foreground text-base border border-input outline-none"
          placeholder="e.g. Secrets of the Deep Sea"
          value={title}
          aria-invalid={titleTooLong}
          aria-describedby={`legacy-title-count${titleTooLong ? " legacy-title-error" : ""}`}
          onChange={(event) => handleTitleChange(event.target.value)}
        />
        <span className="text-muted-foreground text-xs">
          This title will identify your video in your library and player.
        </span>
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
          <span
            id="legacy-title-count"
            className={`text-xs ${titleTooLong ? "text-destructive" : title.length >= MAX_TITLE_CHARACTERS * 0.9 ? "text-primary" : "text-muted-foreground"}`}
            aria-live="polite"
          >
            {title.length}/{MAX_TITLE_CHARACTERS} characters
          </span>
          {titleTooLong && (
            <span id="legacy-title-error" className="text-xs text-destructive" role="alert">
              Video title must be {MAX_TITLE_CHARACTERS} characters or fewer.
            </span>
          )}
        </div>
      </div>

      {/* What should this Short be about? */}
      <div className="flex flex-col gap-2">
        <h2 className="font-semibold text-2xl tracking-tight !mb-0">
          What should this Short be about?
        </h2>
        <span className="text-muted-foreground text-sm">
          Be specific or stay broad — we&apos;ll find the angle.
        </span>
      </div>

      {/* Theme / Category */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between ">
          <span className="font-medium text-sm cursor-pointer">Choose a genre</span>
          {selectTopic && (
            <span className="text-xs text-primary font-medium ">
              Selected: {selectTopic}
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2 ">
          {suggestions.map((suggestion, index) => {
            const isSelected = suggestion === selectTopic;
            return (
              <Button
                type="button"
                variant={isSelected ? "default" : "outline"}
                size="sm"
                key={index}
                className={`cursor-pointer text-xs transition-all  ${isSelected
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                    : "hover:border-primary/50"
                  }`}
                onClick={() => handleThemeClick(suggestion)}
              >
                {suggestion}
              </Button>
            );
          })}
        </div>
      </div>

      {/* Specific Topic / Story Details */}
      <div>
        <label htmlFor="legacy-custom-topic" className="text-sm font-semibold text-foreground">
          Custom Topic or Story Idea
        </label>
        <p className="text-xs text-muted-foreground mt-0.5 mb-2 !mt-0">
          Enter what you want the video to be about (or leave blank to
          auto-create a story for the chosen theme).
        </p>
        <Textarea
          id="legacy-custom-topic"
          rows={3}
          value={customTopic}
          placeholder="e.g. The mysterious disappearance of Flight 19 in the Bermuda Triangle..."
          aria-invalid={topicTooLong}
          aria-describedby={`legacy-topic-count${topicTooLong ? " legacy-topic-error" : ""}`}
          onChange={(event) => handleCustomTopicChange(event.target.value)}
          className="resize-none rounded-lg bg-card text-foreground text-base border border-input outline-none"
        />
        <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 mt-2">
          <span
            id="legacy-topic-count"
            className={`text-xs ${topicTooLong ? "text-destructive" : customTopic.length >= MAX_TOPIC_CHARACTERS * 0.9 ? "text-primary" : "text-muted-foreground"}`}
            aria-live="polite"
          >
            {customTopic.length}/{MAX_TOPIC_CHARACTERS} characters
          </span>
          {topicTooLong && (
            <span id="legacy-topic-error" className="text-xs text-destructive" role="alert">
              {customTopicTooLong
                ? `Topic must be ${MAX_TOPIC_CHARACTERS} characters or fewer.`
                : `The selected genre makes the saved topic exceed ${MAX_TOPIC_CHARACTERS} characters.`}
            </span>
          )}
        </div>
      </div>

      <CreditNotice />

      {/* Generate Script Button */}
      <div className="flex items-center gap-4">
        <Button
          type="button"
          size="default"
          className="cursor-pointer font-semibold rounded-md bg-primary text-primary-foreground text-sm gap-2 shadow-md"
          disabled={loading || !hasVideoCredit(credits) || titleTooLong || topicTooLong}
          onClick={GenerateScript}
        >
          {loading ? (
            <Loader2Icon className="h-4 w-4 animate-spin" />
          ) : (
            <SparklesIcon className="h-4 w-4" />
          )}
          {loading ? "Generating..." : "Generate scripts"}
        </Button>
      </div>

      {/* Generated Scripts */}
      {scripts.length > 0 && (
        <div
          ref={scriptsRef}
          className="mt-4 scroll-mt-24 pt-4 border-t border-border/40"
        >
          <h3 className="text-base font-semibold text-foreground mb-1 !mb-1">
            Choose Your Voiceover Script
          </h3>
          <p className="text-xs text-muted-foreground mb-3 !mt-0">
            Select a script to use it for your video:
          </p>

          <div
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            role="radiogroup"
            aria-label="Choose a voiceover script"
          >
            {scripts.map((item, index) => {
              const isSelected = selectedScriptIndex === index;
              return (
                <article
                  key={index}
                  ref={(element) => {
                    scriptCardRefs.current[index] = element;
                  }}
                  role="radio"
                  aria-checked={isSelected}
                  tabIndex={isSelected || selectedScriptIndex == null && index === 0 ? 0 : -1}
                  className={`relative w-full cursor-pointer text-left p-4 pr-11 border rounded-xl transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${
                    isSelected
                      ? "border-primary bg-primary/10 shadow-sm"
                      : "border-border/60 hover:-translate-y-0.5 hover:border-primary/50 hover:bg-muted/50 hover:shadow-sm"
                  }`}
                  onClick={() => handleSelectScript(item, index)}
                  onKeyDown={(event) => handleScriptKeyDown(event, index)}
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
                      {item.content.split(/\s+/).length} words
                    </span>
                  </div>
                  <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-wrap mb-3">
                    {item.content}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default Topic;
