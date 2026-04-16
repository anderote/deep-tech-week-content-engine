import React from "react";
import { useCurrentFrame } from "remotion";
import { fadeIn } from "../lib/presets.js";
import type { ThemeConfig } from "../lib/types.js";

interface BrandedProps {
  theme: ThemeConfig;
  children: React.ReactNode;
  showGradientOverlay?: boolean;
}

export const Branded: React.FC<BrandedProps> = ({
  theme,
  children,
  showGradientOverlay = true,
}) => {
  const frame = useCurrentFrame();
  const borderOpacity = fadeIn(frame, 0, 15);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        position: "relative",
        fontFamily: theme.typography.headingFont,
        color: theme.colors.text,
        overflow: "hidden",
      }}
    >
      {children}

      {showGradientOverlay && (
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: "50%",
            background: `linear-gradient(transparent, ${theme.colors.background}cc)`,
            pointerEvents: "none",
          }}
        />
      )}

      {/* Accent border at bottom */}
      <div
        style={{
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          height: 4,
          background: theme.colors.accent,
          opacity: borderOpacity,
        }}
      />
    </div>
  );
};
