import React from "react";
import { useCurrentFrame } from "remotion";
import { fadeIn, slideIn } from "../lib/presets.js";

interface TextRevealProps {
  text: string;
  startFrame: number;
  durationFrames?: number;
  fontSize?: number;
  color?: string;
  fontFamily?: string;
  fontWeight?: number;
  slideFromX?: number;
  style?: React.CSSProperties;
}

export const TextReveal: React.FC<TextRevealProps> = ({
  text,
  startFrame,
  durationFrames = 20,
  fontSize = 48,
  color = "#ffffff",
  fontFamily = "sans-serif",
  fontWeight = 700,
  slideFromX = 40,
  style,
}) => {
  const frame = useCurrentFrame();
  const opacity = fadeIn(frame, startFrame, durationFrames);
  const translateX = slideIn(frame, startFrame, durationFrames, slideFromX);

  return (
    <div
      style={{
        opacity,
        transform: `translateX(${translateX}px)`,
        fontSize,
        color,
        fontFamily,
        fontWeight,
        ...style,
      }}
    >
      {text}
    </div>
  );
};
