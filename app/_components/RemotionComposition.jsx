import React from "react";
import {
  AbsoluteFill,
  Sequence,
  Img,
  useVideoConfig,
  useCurrentFrame,
  interpolate,
  spring,
  Audio,
} from "remotion";
// Relative imports on purpose: the Remotion bundle only reads tsconfig paths,
// and this project defines the "@/*" alias in jsconfig.json.
import { resolveCaptionStyle } from "../../lib/captionStyles";
import { CAPTION_FONT_FAMILIES, DEFAULT_FONT_FAMILY } from "../../remotion/fonts";

function RemotionComposition({ videoData }) {
  const captions = videoData?.captionJson;
  const { fps } = useVideoConfig();
  const frame = useCurrentFrame();
  const imageList = videoData?.images;

  if (!Array.isArray(imageList) || imageList.length === 0) {
    return <div>Loading...</div>;
  }

  const totalDuration = captions?.[captions.length - 1]?.end * fps || 0;
  const framePerImage = totalDuration / imageList.length;

  // Caption styling — WYSIWYG with the in-app preview. The selected style is
  // looked up in the shared registry and applied as *inline* properties, since
  // the Remotion bundle ships no CSS/Tailwind (class names are inert here). The
  // colour and font the user picked override the style's own defaults,
  // including gradient fills when an explicit color is selected.
  const captionConfig = videoData?.caption || {};
  const captionRender = resolveCaptionStyle(captionConfig);
  const captionPosition = captionConfig.position || "bottom";
  const captionColor = captionRender.color;
  const captionFont = CAPTION_FONT_FAMILIES[captionRender.fontFamily] || captionRender.fontFamily || DEFAULT_FONT_FAMILY;

  // Map the chosen position to vertical placement inside the 9:16 frame.
  const captionContainerStyle =
    captionPosition === "top"
      ? { justifyContent: "flex-start", paddingTop: "12%" }
      : captionPosition === "middle"
      ? { justifyContent: "center" }
      : { justifyContent: "flex-end", paddingBottom: "12%" };

  // Use a brief overlap so transitions do not obscure the narration beats.
  const overlap = Math.max(1, Math.min(Math.round(fps * 0.25), Math.floor(framePerImage / 4))); // Brief dissolve keeps each visual beat readable

  // Premount each upcoming scene ~2s before it appears so Remotion starts
  // fetching/decoding its image early. Without this the <Img> delayRender
  // blocks the first visible frame on a cold cache, which shows up as a pop-in
  // or blank frame between scenes.
  const premountFor = Math.min(
    Math.ceil(fps * 2),
    Math.max(1, Math.ceil(framePerImage)),
  );

  const getCurrentCaption = () => {
    const currentTime = frame / fps;
    const currentCaption = captions?.find(
      (item) => currentTime >= item?.start && currentTime <= item?.end
    );
    return currentCaption ? currentCaption?.word : "";
  };
  return (
    <div>
      <AbsoluteFill style={{ backgroundColor: "black" }}>
        {imageList.map((item, index) => {
          const startTime = Math.floor(index * framePerImage) - overlap;
          const endTime = Math.ceil((index + 1) * framePerImage) + overlap;
          const adjustedStartTime = startTime < 0 ? 0 : startTime;
          const duration = endTime - adjustedStartTime;

          // For calculating animations
          const relativeFrame = frame - adjustedStartTime;

          // Calculate opacity for crossfade effect
          let opacity = 1;
          if (index > 0) {
            // Fade in at the start of this image's sequence
            opacity = interpolate(relativeFrame, [0, overlap], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            });
          }

          if (index < imageList.length - 1) {
            // Fade out at the end of this image's sequence
            const fadeOutStart = duration - overlap;
            if (relativeFrame > fadeOutStart) {
              opacity = interpolate(
                relativeFrame,
                [fadeOutStart, duration],
                [1, 0],
                { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
              );
            }
          }

          // Smoother scale animation using spring
          const scale = spring({
            frame: relativeFrame,
            fps,
            config: {
              damping: 200,
              mass: 0.5,
              stiffness: 200,
            },
            durationInFrames: duration,
            from: index % 2 === 0 ? 1 : 1.1,
            to: index % 2 === 0 ? 1.1 : 1,
          });

          return (
            <Sequence
              key={index}
              from={adjustedStartTime}
              durationInFrames={duration}
              premountFor={index > 0 ? premountFor : 0}
            >
              <AbsoluteFill>
                <Img
                  src={item}
                  style={{
                    width: "100%",
                    height: "100%",
                    objectFit: "cover",
                    opacity,
                    transform: `scale(${scale})`,
                  }}
                />
              </AbsoluteFill>
            </Sequence>
          );
        })}
      </AbsoluteFill>
      {captionConfig.filmGrain && (
        <AbsoluteFill style={{ pointerEvents: "none", opacity: 0.08, mixBlendMode: "screen" }}>
          <svg width="100%" height="100%">
            <filter id="film-grain"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" seed={Math.floor(frame / 3) % 100} /></filter>
            <rect width="100%" height="100%" filter="url(#film-grain)" />
          </svg>
        </AbsoluteFill>
      )}
      <AbsoluteFill
        style={{
          ...captionContainerStyle,
          alignItems: "center",
          textAlign: "center",
          width: "100%",
        }}
      >
        <h2
          style={{
            ...captionRender,
            color: captionColor,
            fontFamily: captionFont,
            fontSize: captionRender.fontSize || "52px",
            fontWeight: captionRender.fontWeight || "700",
            textShadow:
              captionRender.textShadow || "2px 2px 10px rgba(0,0,0,0.75)",
            margin: 0,
            maxWidth: "90%",
            lineHeight: 1.15,
            display: "inline-block",
            textAlign: "center",
          }}
        >
          {getCurrentCaption()}
        </h2>
      </AbsoluteFill>
      {videoData?.audioUrl && <Audio src={videoData?.audioUrl} />}
    </div>
  );
}

export default RemotionComposition;
