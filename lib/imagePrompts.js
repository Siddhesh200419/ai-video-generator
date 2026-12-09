const styles = {
  cinematic: "Cinematic film still, deliberate lighting, natural textures and restrained film color grading",
  "dark fantasy": "Dark fantasy illustration, painterly enchanted environments, shadowy jewel tones and mysterious atmosphere",
  anime: "Hand-drawn anime illustration, clean ink contours, cel shading and expressive character design",
  comic: "Comic book illustration, bold ink outlines, halftone shading and graphic color blocks",
  "realistic photo": "Realistic photography, natural light, believable materials and lifelike proportions",
  watercolor: "Watercolor painting on textured paper, translucent pigment washes, soft edges and visible paper grain",
  cyberpunk: "Cyberpunk concept art, neon cyan and magenta, futuristic urban materials and high contrast",
  "minimal 3d": "Minimal 3D illustration, simple rounded geometry, matte materials, soft studio light and uncluttered composition",
};
const aliases = { realistic: "realistic photo", gta: "comic", cartoon: "minimal 3d" };

export function buildImagePrompt(scene, videoStyle) {
  if (typeof scene?.imagePrompt !== "string" || !scene.imagePrompt.trim()) {
    throw new Error("Storyboard scene is missing its image prompt");
  }
  if (typeof videoStyle !== "string" || !videoStyle.trim()) {
    throw new Error("A visual style is required for image generation");
  }
  const key = videoStyle.trim().toLowerCase();
  const direction = styles[aliases[key] || key] || videoStyle.trim();
  const prefix = `Visual style for this entire image: ${direction}. `;
  const suffix = " Compose for a vertical 9:16 crop with the focal subject centered and clear caption space. No lettering, logos or watermarks.";
  // Cloudflare's FLUX prompt limit is 2048 characters. Preserve the style and
  // composition instructions even if the storyboard returns an oversized scene.
  return prefix + scene.imagePrompt.trim().slice(0, 2048 - prefix.length - suffix.length) + suffix;
}
