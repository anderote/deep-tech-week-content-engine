import React from "react";
import { useCurrentFrame } from "remotion";
import { kenBurns } from "../lib/presets.js";

interface KenBurnsProps {
  src: string;
  durationInFrames: number;
  zoomFrom?: number;
  zoomTo?: number;
  panX?: number;
  panY?: number;
  style?: React.CSSProperties;
}

export const KenBurns: React.FC<KenBurnsProps> = ({
  src,
  durationInFrames,
  zoomFrom = 1.0,
  zoomTo = 1.15,
  panX = -20,
  panY = -10,
  style,
}) => {
  const frame = useCurrentFrame();
  const { scale, translateX, translateY } = kenBurns(
    frame,
    durationInFrames,
    zoomFrom,
    zoomTo,
    panX,
    panY
  );

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        overflow: "hidden",
        position: "absolute",
        top: 0,
        left: 0,
        ...style,
      }}
    >
      <img
        src={src}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${scale}) translate(${translateX}px, ${translateY}px)`,
        }}
      />
    </div>
  );
};
