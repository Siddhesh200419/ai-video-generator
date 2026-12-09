// Shared caption style registry — the single source of truth for both the
// in-app preview and the Remotion render.
//
// Two representations are kept per style on purpose:
//   - `style` / `badgeClass`: Tailwind classes, used by the browser preview.
//   - `render`: plain inline-style properties, used by the Remotion render.
//     The Remotion bundle ships no CSS/Tailwind, so class names have no effect
//     there; without `render` every caption rendered identically.
export const CAPTION_STYLES = [
  {
    name: "Bold word-by-word highlight",
    previewText: "ONE TINY",
    style: "text-yellow-400 text-3xl font-extrabold uppercase tracking-wide",
    badgeClass: "text-yellow-400",
    render: {
      color: "#facc15",
      fontWeight: 800,
      textTransform: "uppercase",
      letterSpacing: "0.05em",
    },
  },
  {
    name: "Karaoke",
    previewText: "ONE TINY",
    style:
      "text-white text-3xl font-bold italic drop-shadow-lg tracking-wide border-b-2 border-yellow-400",
    badgeClass: "border-b-2 border-yellow-400 text-white",
    render: {
      color: "#ffffff",
      fontWeight: 700,
      fontStyle: "italic",
      letterSpacing: "0.02em",
      textShadow: "0 3px 12px rgba(0,0,0,0.65)",
      borderBottom: "6px solid #facc15",
      paddingBottom: "4px",
    },
  },
  {
    name: "Minimal clean",
    previewText: "one tiny chorus",
    style: "text-zinc-100 text-2xl font-light tracking-tight",
    badgeClass: "text-zinc-200 font-light",
    render: {
      color: "#f4f4f5",
      fontWeight: 300,
      fontSize: "42px",
      letterSpacing: "-0.01em",
      textShadow: "0 2px 8px rgba(0,0,0,0.75)",
    },
  },
  {
    name: "Outline pop",
    previewText: "ONE TINY",
    style:
      "text-cyan-400 text-3xl font-black uppercase tracking-wider drop-shadow-md",
    badgeClass: "text-cyan-400",
    render: {
      color: "#22d3ee",
      fontWeight: 900,
      textTransform: "uppercase",
      letterSpacing: "0.08em",
      textShadow: "0 3px 10px rgba(0,0,0,0.55)",
    },
  },
  {
    name: "Boxed",
    previewText: "ONE TINY",
    style:
      "bg-card text-foreground px-2 py-0.5 rounded text-2xl font-extrabold uppercase",
    badgeClass: "bg-white text-black px-1 py-0.5 rounded font-extrabold",
    render: {
      color: "#0a0a0a",
      backgroundColor: "#ffffff",
      padding: "8px 18px",
      borderRadius: "10px",
      fontWeight: 800,
      fontSize: "42px",
      textTransform: "uppercase",
    },
  },
  {
    name: "Fire",
    previewText: "FIRE CHORUS",
    style:
      "text-transparent bg-gradient-to-r from-orange-400 to-red-600 bg-clip-text text-3xl font-extrabold uppercase tracking-wide",
    badgeClass:
      "text-transparent bg-gradient-to-r from-orange-400 to-red-600 bg-clip-text font-extrabold",
    render: {
      backgroundImage: "linear-gradient(90deg, #fb923c, #dc2626)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
      fontWeight: 800,
      textTransform: "uppercase",
      letterSpacing: "0.05em",
      textShadow: "none",
    },
  },
  {
    name: "Neon",
    previewText: "NEON POP",
    style:
      "text-green-400 text-3xl font-extrabold uppercase tracking-wide border border-green-300 px-1",
    badgeClass: "text-green-400 border border-green-300 px-1",
    render: {
      color: "#4ade80",
      border: "3px solid #86efac",
      borderRadius: "8px",
      padding: "4px 14px",
      fontWeight: 800,
      textTransform: "uppercase",
      letterSpacing: "0.05em",
      textShadow: "0 0 16px rgba(74,222,128,0.9)",
    },
  },
  {
    name: "Retro",
    previewText: "RETRO CHORUS",
    style: "text-amber-400 text-3xl font-bold tracking-tight font-mono",
    badgeClass: "text-amber-400 font-mono",
    render: {
      color: "#fbbf24",
      fontWeight: 700,
      letterSpacing: "-0.01em",
      fontFamily: "'JetBrains Mono', monospace",
    },
  },
  {
    name: "Glitch",
    previewText: "GLITCH MODE",
    style:
      "text-pink-400 text-3xl font-extrabold uppercase tracking-wider drop-shadow-[2px_2px_0_rgba(34,211,238,0.8)]",
    badgeClass:
      "text-pink-400 drop-shadow-[1px_1px_0_rgba(34,211,238,0.9)] font-extrabold",
    render: {
      color: "#f472b6",
      fontWeight: 800,
      textTransform: "uppercase",
      letterSpacing: "0.08em",
      textShadow: "3px 3px 0 rgba(34,211,238,0.9)",
    },
  },
  {
    name: "Gaming",
    previewText: "GAME ON",
    style:
      "text-transparent bg-gradient-to-r from-purple-400 to-blue-500 bg-clip-text text-3xl font-black uppercase tracking-wider",
    badgeClass:
      "text-transparent bg-gradient-to-r from-purple-400 to-blue-500 bg-clip-text font-black",
    render: {
      backgroundImage: "linear-gradient(90deg, #c084fc, #3b82f6)",
      WebkitBackgroundClip: "text",
      backgroundClip: "text",
      color: "transparent",
      fontWeight: 900,
      textTransform: "uppercase",
      letterSpacing: "0.06em",
      textShadow: "none",
    },
  },
  {
    name: "Elegant",
    previewText: "Elegant",
    style: "text-zinc-100 text-2xl font-serif italic tracking-wide",
    badgeClass: "text-zinc-100 italic font-serif",
    render: {
      color: "#f4f4f5",
      fontStyle: "italic",
      fontWeight: 400,
      fontFamily: "Georgia, 'Times New Roman', serif",
      fontSize: "42px",
      letterSpacing: "0.03em",
    },
  },
  {
    name: "Bold outline",
    previewText: "STAND OUT",
    style:
      "text-white text-3xl font-extrabold uppercase tracking-wide drop-shadow-[0_2px_0_rgba(0,0,0,0.9)]",
    badgeClass:
      "text-white font-extrabold drop-shadow-[0_1px_0_rgba(0,0,0,0.9)]",
    render: {
      color: "#ffffff",
      fontWeight: 800,
      textTransform: "uppercase",
      letterSpacing: "0.05em",
      textShadow: "0 3px 0 rgba(0,0,0,0.9), 0 0 8px rgba(0,0,0,0.6)",
    },
  },
];

export function getCaptionStyle(name) {
  const aliases = { Youtuber: "Bold word-by-word highlight", Superme: "Karaoke", Minimalist: "Minimal clean", Tech: "Retro", Luxury: "Bold word-by-word highlight", Modern: "Gaming", Classic: "Elegant", Futuristic: "Outline pop", Vibrant: "Fire" };
  return CAPTION_STYLES.find((item) => item.name === (aliases[name] || name)) || null;
}

// Used by both preview and export; an explicit color overrides gradient presets too.
export function resolveCaptionStyle(config = {}) {
  const preset = getCaptionStyle(config.name)?.render || {};
  return {
    ...preset,
    fontFamily: config.font || preset.fontFamily || "Bricolage Grotesque",
    color: config.color || preset.color || "#facc15",
    ...(config.color && preset.backgroundImage ? { backgroundImage: "none", backgroundClip: "initial", WebkitBackgroundClip: "initial" } : {}),
    ...(config.color && preset.borderBottom ? { borderBottomColor: config.color } : {}),
    ...(config.color && preset.border ? { borderColor: config.color, textShadow: `0 0 16px ${config.color}` } : {}),
  };
}
