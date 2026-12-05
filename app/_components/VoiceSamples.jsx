"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Pause, Play } from "lucide-react";

export default function VoiceSamples({ voices }) {
  const audio = useRef(null);
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    const current = audio.current;
    audio.current = null;
    current?.pause();
  }, []);

  const preview = (voice) => {
    const previous = audio.current;
    audio.current = null;
    previous?.pause();
    setError("");
    setLoading(false);
    if (active === voice.id) {
      setActive(null);
      return;
    }
    const sample = new Audio(`/voices/${voice.id}.wav`);
    audio.current = sample;
    setActive(voice.id);
    setLoading(true);
    const fail = () => {
      if (audio.current !== sample) return;
      setActive(null);
      setLoading(false);
      setError(`Couldn't play ${voice.name}. Please try again.`);
    };
    sample.onplaying = () => {
      if (audio.current === sample) setLoading(false);
    };
    sample.onended = () => {
      if (audio.current === sample) { setActive(null); setLoading(false); }
    };
    sample.onerror = fail;
    sample.play().catch(fail);
  };

  return (
    <div>
      <p className="text-muted-foreground text-sm !mt-0 mb-4">Press play to find the voice for your next story.</p>
      <div className="rounded-xl border border-border divide-y divide-border overflow-hidden">
        {voices.map((voice) => {
          const selected = active === voice.id;
          return (
            <button key={voice.id} type="button" onClick={() => preview(voice)} aria-label={`${selected ? "Stop" : "Preview"} ${voice.name}`} aria-pressed={selected}
              className={`voice-sample flex w-full text-left px-4 py-3 items-center gap-4 transition-colors ${selected ? "bg-accent" : "bg-card hover:bg-muted"}`}>
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-full ${selected ? "bg-primary text-primary-foreground" : "bg-muted text-foreground"}`}>
                {selected && loading ? <Loader2 size={15} className="animate-spin" /> : selected ? <Pause size={15} /> : <Play size={15} />}
              </span>
              <span className="flex flex-1 min-w-0 flex-col gap-1">
                <span className="font-medium text-sm truncate">{voice.name}</span>
                <span className="text-muted-foreground text-xs truncate">{voice.detail}</span>
              </span>
              <span className="voice-wave flex items-center gap-1 shrink-0 text-primary" data-playing={selected && !loading} aria-hidden="true">
                {[8, 16, 24, 12, 20, 8].map((height, index) => <span key={index} className="rounded-full bg-current w-1" style={{ height, animationDelay: `${index * 90}ms` }} />)}
              </span>
            </button>
          );
        })}
      </div>
      <p role="status" className="text-destructive text-sm !mt-2">{error}</p>
    </div>
  );
}
