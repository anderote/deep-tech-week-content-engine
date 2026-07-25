import { describe, it, expect } from "vitest";
import { computeSceneFrames, totalDurationInFrames } from "./storyboard-timing.js";
import { createEmptyScene } from "../../shared/storyboard-types.js";

function scene(order: number, durationMs: number) {
  return { ...createEmptyScene(order), id: `s${order}`, durationMs };
}

describe("computeSceneFrames", () => {
  it("uses duration hints when there are no cues", () => {
    const ranges = computeSceneFrames([scene(0, 2000), scene(1, 3000)], [], 30);
    expect(ranges).toEqual([
      { sceneId: "s0", startFrame: 0, durationInFrames: 60 },
      { sceneId: "s1", startFrame: 60, durationInFrames: 90 },
    ]);
  });

  it("snaps an internal boundary to a cue within 2000ms", () => {
    // nominal boundary at 2000ms; cue at 2400ms -> boundary moves to 2400ms
    const cues = [{ timestampMs: 2400, label: "beat" }];
    const ranges = computeSceneFrames([scene(0, 2000), scene(1, 3000)], cues, 30);
    expect(ranges[0].durationInFrames).toBe(72); // 2400ms @ 30fps
    expect(ranges[1].startFrame).toBe(72);
    expect(ranges[1].durationInFrames).toBe(78); // total still 5000ms -> 150 frames
  });

  it("ignores cues farther than 2000ms from the nominal boundary", () => {
    const cues = [{ timestampMs: 9000, label: "drop" }];
    const ranges = computeSceneFrames([scene(0, 2000), scene(1, 3000)], cues, 30);
    expect(ranges[0].durationInFrames).toBe(60);
  });

  it("keeps boundaries monotonic with at least 500ms per scene", () => {
    // both boundaries would snap to the same 2100ms cue; second must be pushed to 2600ms
    const cues = [{ timestampMs: 2100, label: "beat" }];
    const ranges = computeSceneFrames(
      [scene(0, 2000), scene(1, 500), scene(2, 3000)],
      cues,
      30
    );
    expect(ranges[0].durationInFrames).toBe(63); // 2100ms
    expect(ranges[1].durationInFrames).toBeGreaterThanOrEqual(15); // >= 500ms
  });

  it("sorts scenes by order", () => {
    const ranges = computeSceneFrames([scene(1, 3000), scene(0, 2000)], [], 30);
    expect(ranges[0].sceneId).toBe("s0");
  });

  it("returns empty for no scenes", () => {
    expect(computeSceneFrames([], [], 30)).toEqual([]);
  });
});

describe("totalDurationInFrames", () => {
  it("sums to the last frame", () => {
    const ranges = computeSceneFrames([scene(0, 2000), scene(1, 3000)], [], 30);
    expect(totalDurationInFrames(ranges)).toBe(150);
  });

  it("is at least 1 for empty input", () => {
    expect(totalDurationInFrames([])).toBe(1);
  });
});
