// Loads the caption fonts into the Remotion bundle so the font the user picked
// actually renders in the MP4. Without this the render has none of these
// families installed and silently falls back to a system font — which is why
// every generated video appeared to use the same font.
//
// loadFont() runs at module scope so Remotion waits for the font before
// rendering, instead of capturing frames with a fallback font.
import { loadFont as loadBricolageGrotesque } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadOutfit } from "@remotion/google-fonts/Outfit";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";

export const CAPTION_FONT_FAMILIES = {
  "Bricolage Grotesque": loadBricolageGrotesque().fontFamily,
  Inter: loadInter().fontFamily,
  Outfit: loadOutfit().fontFamily,
  "JetBrains Mono": loadJetBrainsMono().fontFamily,
};

export const DEFAULT_FONT_FAMILY = CAPTION_FONT_FAMILIES.Inter;
