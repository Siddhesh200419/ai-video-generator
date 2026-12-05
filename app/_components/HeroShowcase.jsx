"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Languages, Pause, Play, VolumeX } from "lucide-react";
import { useAuthContext } from "../provider";

// Lightweight, silent homepage excerpts. Full downloaded clips stay in /videos.
const SHOWCASE = [
  { id: "anime", name: "Anime", title: "A different world. Your story." },
  { id: "realistic", name: "Realistic", title: "Make every detail matter." },
  { id: "cartoon", name: "Cartoon", title: "Give imagination a voice." },
  { id: "gta", name: "GTA", title: "A story with its own attitude." },
  { id: "space", name: "Space", title: "Take your audience somewhere new." },
];

export default function HeroShowcase() {
  const { user } = useAuthContext();
  const [selected, setSelected] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [visible, setVisible] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const video = useRef(null);
  const stage = useRef(null);
  const current = SHOWCASE[selected];
  const next = SHOWCASE[(selected + 1) % SHOWCASE.length];

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => { setReducedMotion(query.matches); setPaused(query.matches); };
    sync();
    query.addEventListener("change", sync);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.15 });
    observer.observe(stage.current);
    return () => { query.removeEventListener("change", sync); observer.disconnect(); };
  }, []);

  useEffect(() => { setPlaybackError(false); }, [selected]);

  useEffect(() => {
    const player = video.current;
    if (!visible || paused) { player.pause(); return; }
    let cancelled = false;
    player.play().catch(() => { if (!cancelled) setPaused(true); });
    return () => { cancelled = true; player.pause(); };
  }, [selected, visible, paused]);

  return (
    <section className="studio-hero" aria-labelledby="hero-title">
      <div className="studio-copy">
        <div className="studio-eyebrow"><span /> THE SHORT-FORM VIDEO STUDIO</div>
        <h1 id="hero-title">Your idea.{" "}<br />Your language.<br /><em>Your next Short.</em></h1>
        <p className="studio-description">Create videos worth stopping for. Turn a topic into a ready-to-share Short with AI-written scripts, narration, visuals, and captions.</p>
        <div className="studio-languages" aria-label="Supported video creation languages">
          <Languages size={17} aria-hidden="true" />
          <span>English</span><i /> <span lang="hi">हिन्दी <small>Hindi</small></span><i /><span lang="mr">मराठी <small>Marathi</small></span>
        </div>
        <div className="studio-actions">
          <Link href={user ? "/dashboard" : "/sign-up"} className="studio-primary">Create your first video <ArrowRight size={17} aria-hidden="true" /></Link>
          <a href="#how-it-works" className="studio-secondary">How it works <ArrowRight size={15} aria-hidden="true" /></a>
        </div>
        <div className="studio-reassurance"><Check size={14} aria-hidden="true" /> Review your script, voice, and style before rendering.</div>
        <dl className="studio-stats">
          <div><dt>7</dt><dd>Visual styles</dd></div>
          <div><dt>10</dt><dd>Distinct voices</dd></div>
          <div><dt>3</dt><dd>Languages</dd></div>
          <div><dt>9:16</dt><dd>Vertical video</dd></div>
        </dl>
      </div>

      <div ref={stage} className="studio-showcase">
        <div className="studio-stage-heading"><span>THE POSSIBILITIES, IN MOTION</span><span>0{selected + 1} / 0{SHOWCASE.length}</span></div>
        <div className="studio-stage">
          <div className="studio-stage-grid" aria-hidden="true" />
          <button className="studio-next-preview" type="button" onClick={() => setSelected((selected + 1) % SHOWCASE.length)} aria-label={`Explore ${next.name} preview`}>
            <Image src={`/videos/previews/${next.id}.jpg`} alt="" fill sizes="(max-width: 700px) 110px, 200px" />
            <span>{next.name}<ArrowRight size={15} /></span>
          </button>
          <div className="studio-player">
            <video key={current.id} ref={video} src={visible ? `/videos/previews/${current.id}.mp4` : undefined} poster={`/videos/previews/${current.id}.jpg`} muted loop playsInline preload="none" aria-label={`${current.name} visual inspiration preview`} onError={() => { setPlaybackError(true); setPaused(true); }} />
            <div className="studio-player-top"><span><span className="studio-status-dot" />{current.name}</span><span>9:16</span></div>
            <div className="studio-player-bottom">
              <div className="studio-player-controls">
                <span><VolumeX size={13} aria-hidden="true" /> Silent preview</span>
                <button type="button" onClick={() => setPaused(!paused)} aria-label={paused ? "Play preview" : "Pause preview"} aria-pressed={!paused} disabled={playbackError}>{paused ? <Play size={17} /> : <Pause size={17} />}</button>
              </div>
            </div>
          </div>
          <div className="studio-format-note"><span>Made for the small screen.</span><strong>Built for big ideas.</strong></div>
        </div>
        <div className="studio-style-picker" role="group" aria-label="Choose a video preview">
          {SHOWCASE.map((item, index) => <button type="button" key={item.id} aria-pressed={selected === index} onClick={() => setSelected(index)}>{item.name}</button>)}
        </div>
        <p className="studio-preview-footnote" role="status">{playbackError ? "Preview unavailable. Try another style." : reducedMotion && paused ? "Choose a style. Press play to preview." : current.title}</p>
      </div>
    </section>
  );
}
