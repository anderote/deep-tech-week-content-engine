import type { Scene, AudioCue } from "../../shared/storyboard-types.js";

export interface SceneFrameRange {
  sceneId: string;
  startFrame: number;
  durationInFrames: number;
}

const SNAP_WINDOW_MS = 2000;
const MIN_SCENE_MS = 500;

export function computeSceneFrames(
  scenes: Scene[],
  cues: AudioCue[],
  fps: number
): SceneFrameRange[] {
  const ordered = [...scenes].sort((a, b) => a.order - b.order);
  if (ordered.length === 0) return [];

  // Nominal cumulative boundaries in ms (end of each scene).
  const boundaries: number[] = [];
  let acc = 0;
  for (const s of ordered) {
    acc += s.durationMs;
    boundaries.push(acc);
  }

  // Snap internal boundaries to the nearest cue within the window.
  const cueTimes = cues.map((c) => c.timestampMs).sort((a, b) => a - b);
  for (let i = 0; i < boundaries.length - 1; i++) {
    let best: number | null = null;
    for (const t of cueTimes) {
      const dist = Math.abs(t - boundaries[i]);
      if (dist <= SNAP_WINDOW_MS && (best === null || dist < Math.abs(best - boundaries[i]))) {
        best = t;
      }
    }
    if (best !== null) boundaries[i] = best;
  }

  // Force monotonic with a minimum scene length.
  let prev = 0;
  for (let i = 0; i < boundaries.length; i++) {
    if (boundaries[i] < prev + MIN_SCENE_MS) boundaries[i] = prev + MIN_SCENE_MS;
    prev = boundaries[i];
  }

  const toFrame = (ms: number) => Math.round((ms / 1000) * fps);
  const ranges: SceneFrameRange[] = [];
  let startMs = 0;
  for (let i = 0; i < ordered.length; i++) {
    const startFrame = toFrame(startMs);
    const endFrame = toFrame(boundaries[i]);
    ranges.push({
      sceneId: ordered[i].id,
      startFrame,
      durationInFrames: Math.max(1, endFrame - startFrame),
    });
    startMs = boundaries[i];
  }
  return ranges;
}

export function totalDurationInFrames(ranges: SceneFrameRange[]): number {
  if (ranges.length === 0) return 1;
  const last = ranges[ranges.length - 1];
  return last.startFrame + last.durationInFrames;
}
