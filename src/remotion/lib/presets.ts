import { interpolate, Easing } from "remotion";

export function fadeIn(
  frame: number,
  startFrame: number,
  durationFrames: number
): number {
  return interpolate(frame, [startFrame, startFrame + durationFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
}

export function fadeOut(
  frame: number,
  startFrame: number,
  durationFrames: number
): number {
  return interpolate(frame, [startFrame, startFrame + durationFrames], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.in(Easing.cubic),
  });
}

export function slideIn(
  frame: number,
  startFrame: number,
  durationFrames: number,
  fromX: number
): number {
  return interpolate(
    frame,
    [startFrame, startFrame + durationFrames],
    [fromX, 0],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    }
  );
}

export function scaleReveal(
  frame: number,
  startFrame: number,
  durationFrames: number
): number {
  return interpolate(
    frame,
    [startFrame, startFrame + durationFrames],
    [0.8, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.back(1.2)),
    }
  );
}

export function kenBurns(
  frame: number,
  totalFrames: number,
  zoomFrom: number,
  zoomTo: number,
  panX: number,
  panY: number
): { scale: number; translateX: number; translateY: number } {
  const progress = interpolate(frame, [0, totalFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const scale = interpolate(progress, [0, 1], [zoomFrom, zoomTo]);
  const translateX = interpolate(progress, [0, 1], [0, panX]);
  const translateY = interpolate(progress, [0, 1], [0, panY]);
  return { scale, translateX, translateY };
}

export function textRevealClip(
  frame: number,
  startFrame: number,
  durationFrames: number
): string {
  const progress = interpolate(
    frame,
    [startFrame, startFrame + durationFrames],
    [0, 100],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    }
  );
  return `inset(0 ${100 - progress}% 0 0)`;
}
