"use client";
import React from "react";
import Image from "next/image";
import { Mic2 } from "lucide-react";
import { resolveCaptionStyle } from "@/lib/captionStyles";
import { useCreationContext } from "@/_context/CreationContext";

const styleImages = {
  Realistic: "/realistic.jpeg", Cinematic: "/cinematic.jpeg",
  Anime: "/anime.jpeg", Cyberpunk: "/cyberpunk.jpeg", GTA: "/gta.jpg",
  Watercolor: "/watercolor.jpeg", cartoon: "/cartoon.jpeg",
  "Realistic photo": "/realistic.jpeg", "Dark fantasy": "/cinematic.jpeg",
  Comic: "/gta.jpg", "Minimal 3D": "/cartoon.jpeg",
};

const previewFont = (font) => ({
  "Bricolage Grotesque": "var(--font-display)", Inter: "var(--font-inter)",
  Outfit: "var(--font-outfit)", "JetBrains Mono": "var(--font-code)",
}[font] || font);

// Generation supplies its saved job, so clearing or editing the draft cannot
// change what is shown for a video already being made.
export default function LivePreview({ data, loading = false }) {
  const { formData } = useCreationContext();
  const selected = data === undefined ? formData : data || {};
  const script = selected.script?.trim() || "";
  const caption = selected.caption;
  const captionStyle = caption ? resolveCaptionStyle(caption) : null;
  const generatedImage = selected.images?.[0];
  const themeImage = styleImages[selected.videoStyle];
  const image = generatedImage || themeImage;
  const text = script || selected.topic?.trim() || selected.title?.trim();

  return (
    <aside aria-label="Your video preview" className="flex sticky top-6 flex-col items-center gap-4 h-fit w-full min-w-0">
      <div className="studio-frame relative w-full max-w-[320px] aspect-[9/16] overflow-hidden bg-muted">
        {image && (
          <>
            <Image src={image} alt={generatedImage ? "First generated scene" : `${selected.videoStyle} theme sample`} fill className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-black/40" />
          </>
        )}
        {image && (
          <span className="absolute top-4 right-4 rounded-full border border-white/30 bg-black/60 px-2.5 py-1 text-[10px] text-white">
            {generatedImage ? "GENERATED SCENE" : "THEME SAMPLE"}
          </span>
        )}
        {!text && !image && !caption?.name && !selected.voice && (
          <div className="absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-muted-foreground">
            {loading ? "Loading your video selections…" : "Your selections will appear here as you create your video."}
          </div>
        )}
        {text && !caption?.name && (
          <div className={`absolute inset-0 flex items-center justify-center px-7 text-center ${image ? "text-white" : "text-foreground"}`}>
            <p className="text-base leading-relaxed line-clamp-6 break-words">{text}</p>
          </div>
        )}
        {selected.voice && (
          <div className="absolute left-4 right-4 bottom-4 flex justify-center">
            <div className="flex max-w-full items-center gap-2 rounded-full border border-white/20 bg-black/70 px-3 py-2 text-xs text-white">
              <Mic2 className="size-4 shrink-0" />
              <span className="truncate">Voice · {selected.voice}</span>
            </div>
          </div>
        )}
        {caption?.name && (
          <div className={`absolute inset-x-5 text-center ${
            caption.position === "top" ? "top-[12%]" :
            caption.position === "middle" ? "top-1/2 -translate-y-1/2" : "bottom-[12%]"
          }`}>
            <span style={{ ...captionStyle, fontFamily: previewFont(captionStyle.fontFamily), fontSize: "23px", lineHeight: 1.15, display: "inline-block", maxWidth: "100%", overflowWrap: "anywhere" }}>
              {caption.name}
            </span>
          </div>
        )}
      </div>
      <p className="text-xs text-muted-foreground text-center !m-0">
        9:16 · {generatedImage ? "First scene" : "Selection preview"}
      </p>
    </aside>
  );
}
