# Storyboard-to-Video Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the v2 storyboard-to-video pipeline: AI-generated scene stills (Seedream via fal.ai), opt-in AI video clips (Seedance 2.0), composed in Remotion with cuts synced to a user-provided soundtrack.

**Architecture:** Storyboards are JSON files in `storyboards/` managed by an Express CRUD API. A fal.ai generator adapter fills in per-scene images/videos via an in-memory generation job queue (same pattern as the existing render queue). A new `StoryboardVideo` Remotion composition sequences scenes with transitions, snapping scene boundaries to manual audio cue timestamps. A new dashboard page edits storyboards, triggers generation, and previews/renders.

**Tech Stack:** TypeScript (ESM — all relative imports use `.js` extensions), Express 5, Remotion 4, React 19, `@fal-ai/client`, Vitest (new, for pure-logic tests).

## Global Constraints

- **NEVER commit.** The user decides commit boundaries. Skip every "commit" convention from other skills.
- ESM project: every relative import ends in `.js` (even in `.tsx` files importing `.ts`).
- API server runs on port **4001** (from `PORT` in `.env`). Vite dev server (3001) proxies `/api` to it. Both are already running (`tsx watch` auto-reloads the server; Vite hot-reloads the web app). Do not start or kill servers.
- `FAL_KEY` is already in `.env` (gitignored). Never print it or copy it anywhere else.
- Routes follow the existing style: try/catch, `res.status(500).json({ error: String(err) })`, 400 for missing fields, 404 for not-found.
- Verification commands: `npm run typecheck` and `npx vitest run` must pass at the end of every task.
- Real fal.ai generation costs money: images ~$0.03, video ~$0.50–1.00 per scene. Only Task 7 calls the real API, and only for ONE image.

---

### Task 1: Scaffolding, dependencies, shared types

**Files:**
- Create: `storyboards/.gitkeep`, `audio/.gitkeep`, `assets/generated/.gitkeep`
- Create: `src/shared/storyboard-types.ts`
- Modify: `.gitignore`, `CLAUDE.md`, `package.json` (via npm install)

**Interfaces:**
- Produces: `Storyboard`, `Scene`, `AudioCue`, `GenerationJob` types; `createEmptyStoryboard(name, conferenceId)` factory. All later tasks import from `src/shared/storyboard-types.js`.

- [ ] **Step 1: Create directories and gitignore entry**

```bash
mkdir -p storyboards audio assets/generated
touch storyboards/.gitkeep audio/.gitkeep assets/generated/.gitkeep
```

Append to `.gitignore` (keep existing lines):

```
assets/generated/
audio/*
!audio/.gitkeep
```

- [ ] **Step 2: Install dependencies**

```bash
npm install @fal-ai/client
npm install -D vitest
```

Add to `package.json` scripts: `"test": "vitest run"`.

- [ ] **Step 3: Fix CLAUDE.md port comment**

In `CLAUDE.md`, change `npm run dev          # Start Express API server (port 4000)` to `npm run dev          # Start Express API server (port 4001, from PORT in .env)`.

- [ ] **Step 4: Create shared types**

Create `src/shared/storyboard-types.ts`:

```typescript
import type { ThemeConfig } from "../remotion/lib/types.js";

export type SceneTransition = "cut" | "crossfade" | "wipe" | "zoom";

export interface AudioCue {
  timestampMs: number;
  label: string; // e.g. "beat", "drop", "section-change"
}

export interface Scene {
  id: string;
  order: number;
  description: string; // prompt seed for generation
  durationMs: number;  // hint; audio cues win when present
  style: string;       // mood/direction folded into the prompt
  referenceImagePaths: string[];
  useVideo: boolean;   // opt-in AI video for this scene
  generatedImagePath?: string; // relative to assets/, e.g. "generated/images/x.png"
  generatedVideoPath?: string; // relative to assets/, e.g. "generated/video/x.mp4"
  transition: SceneTransition; // transition INTO this scene
}

export interface Storyboard {
  id: string;
  name: string;
  conferenceId: string;
  eventId?: string;
  scenes: Scene[];
  audioTrackPath: string; // filename inside audio/, "" if unset
  audioCues: AudioCue[];
  themeConfig: ThemeConfig;
}

export interface GenerationJob {
  id: string;
  storyboardId: string;
  sceneId: string;
  kind: "image" | "video";
  status: "queued" | "running" | "complete" | "failed";
  resultPath: string | null; // relative to assets/
  error: string | null;
  createdAt: string;
  completedAt: string | null;
}

const DEFAULT_THEME: ThemeConfig = {
  conferenceId: "",
  name: "Deep Tech Week",
  colors: {
    primary: "#FFDC47",
    secondary: "#1a1a2e",
    accent: "#FFDC47",
    background: "#0a0a1a",
    text: "#ffffff",
  },
  typography: { headingFont: "Inter, sans-serif", bodyFont: "Inter, sans-serif" },
  motionStyle: "cinematic",
  posterStyle: { name: "Futurist", referenceArtists: [], mood: "visionary" },
};

export function createEmptyStoryboard(name: string, conferenceId: string): Storyboard {
  return {
    id: `sb_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name,
    conferenceId,
    scenes: [],
    audioTrackPath: "",
    audioCues: [],
    themeConfig: { ...DEFAULT_THEME, conferenceId },
  };
}

export function createEmptyScene(order: number): Scene {
  return {
    id: `sc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    order,
    description: "",
    durationMs: 4000,
    style: "",
    referenceImagePaths: [],
    useVideo: false,
    transition: "cut",
  };
}
```

- [ ] **Step 5: Verify**

Run: `npm run typecheck` — expected: exit 0, no errors.

---

### Task 2: Scene timing library (TDD)

**Files:**
- Create: `src/remotion/lib/storyboard-timing.ts`
- Test: `src/remotion/lib/storyboard-timing.test.ts`

**Interfaces:**
- Consumes: `Scene`, `AudioCue` from `src/shared/storyboard-types.js`.
- Produces: `computeSceneFrames(scenes: Scene[], cues: AudioCue[], fps: number): SceneFrameRange[]` where `SceneFrameRange = { sceneId: string; startFrame: number; durationInFrames: number }`, and `totalDurationInFrames(ranges: SceneFrameRange[]): number`. Task 5 (composition) and Task 5's `calculateMetadata` depend on these exact names.

Behavior contract:
- Scenes are sorted by `order`. Nominal boundaries are cumulative `durationMs`.
- Each internal boundary (not the start of the first scene, not the end of the last) snaps to the nearest cue `timestampMs` if one is within **2000ms**; otherwise it stays at the nominal position.
- Boundaries are forced monotonic: each boundary is at least **500ms** after the previous one.
- Frame conversion: `Math.round(ms / 1000 * fps)`.

- [ ] **Step 1: Write the failing tests**

Create `src/remotion/lib/storyboard-timing.test.ts`:

```typescript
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/remotion/lib/storyboard-timing.test.ts`
Expected: FAIL — cannot resolve `./storyboard-timing.js`.

- [ ] **Step 3: Implement**

Create `src/remotion/lib/storyboard-timing.ts`:

```typescript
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
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/remotion/lib/storyboard-timing.test.ts`
Expected: all tests PASS. Also run `npm run typecheck` — exit 0.

---

### Task 3: Storyboard store service and CRUD routes

**Files:**
- Create: `src/server/services/storyboard-store.ts`
- Create: `src/server/routes/storyboards.ts`
- Modify: `src/server/index.ts`
- Test: `src/server/services/storyboard-store.test.ts`

**Interfaces:**
- Consumes: `Storyboard`, `createEmptyStoryboard` from `src/shared/storyboard-types.js`.
- Produces (store): `listStoryboards(): Promise<Storyboard[]>`, `getStoryboard(id): Promise<Storyboard | null>`, `saveStoryboard(sb: Storyboard): Promise<void>`, `deleteStoryboard(id): Promise<boolean>`, `listAudioFiles(): Promise<string[]>`, plus `storyboardsDir()` / `audioDir()` helpers that read `process.env.STORYBOARDS_DIR` / `AUDIO_DIR` at call time so tests can override them.
- Produces (HTTP): `GET/POST /api/storyboards`, `GET/PUT/DELETE /api/storyboards/:id`, `GET /api/storyboards/meta/audio-files`; static mount `/audio`. Task 4 adds generation endpoints to this same router file. Task 6 (dashboard) consumes these endpoints.

- [ ] **Step 1: Write the failing tests**

Create `src/server/services/storyboard-store.test.ts`:

```typescript
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import {
  listStoryboards,
  getStoryboard,
  saveStoryboard,
  deleteStoryboard,
} from "./storyboard-store.js";
import { createEmptyStoryboard } from "../../shared/storyboard-types.js";

let dir: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "sb-test-"));
  process.env.STORYBOARDS_DIR = dir;
});

afterEach(async () => {
  delete process.env.STORYBOARDS_DIR;
  await fs.rm(dir, { recursive: true, force: true });
});

describe("storyboard-store", () => {
  it("saves and reads back a storyboard", async () => {
    const sb = createEmptyStoryboard("Test", "conf1");
    await saveStoryboard(sb);
    const loaded = await getStoryboard(sb.id);
    expect(loaded).toEqual(sb);
  });

  it("returns null for a missing id", async () => {
    expect(await getStoryboard("nope")).toBeNull();
  });

  it("rejects path-traversal ids", async () => {
    await expect(getStoryboard("../evil")).rejects.toThrow();
  });

  it("lists storyboards", async () => {
    await saveStoryboard(createEmptyStoryboard("A", "c"));
    await saveStoryboard(createEmptyStoryboard("B", "c"));
    const all = await listStoryboards();
    expect(all.map((s) => s.name).sort()).toEqual(["A", "B"]);
  });

  it("deletes a storyboard", async () => {
    const sb = createEmptyStoryboard("Gone", "c");
    await saveStoryboard(sb);
    expect(await deleteStoryboard(sb.id)).toBe(true);
    expect(await getStoryboard(sb.id)).toBeNull();
    expect(await deleteStoryboard(sb.id)).toBe(false);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx vitest run src/server/services/storyboard-store.test.ts`
Expected: FAIL — cannot resolve `./storyboard-store.js`.

- [ ] **Step 3: Implement the store**

Create `src/server/services/storyboard-store.ts`:

```typescript
import fs from "fs/promises";
import path from "path";
import type { Storyboard } from "../../shared/storyboard-types.js";

export function storyboardsDir(): string {
  return process.env.STORYBOARDS_DIR ?? path.resolve("storyboards");
}

export function audioDir(): string {
  return process.env.AUDIO_DIR ?? path.resolve("audio");
}

function fileFor(id: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new Error(`Invalid storyboard id: ${id}`);
  }
  return path.join(storyboardsDir(), `${id}.json`);
}

export async function listStoryboards(): Promise<Storyboard[]> {
  let files: string[];
  try {
    files = await fs.readdir(storyboardsDir());
  } catch {
    return [];
  }
  const out: Storyboard[] = [];
  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    try {
      out.push(JSON.parse(await fs.readFile(path.join(storyboardsDir(), f), "utf8")));
    } catch (err) {
      console.warn(`Skipping unreadable storyboard file ${f}:`, err);
    }
  }
  return out;
}

export async function getStoryboard(id: string): Promise<Storyboard | null> {
  try {
    return JSON.parse(await fs.readFile(fileFor(id), "utf8"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

export async function saveStoryboard(sb: Storyboard): Promise<void> {
  await fs.mkdir(storyboardsDir(), { recursive: true });
  await fs.writeFile(fileFor(sb.id), JSON.stringify(sb, null, 2));
}

export async function deleteStoryboard(id: string): Promise<boolean> {
  try {
    await fs.unlink(fileFor(id));
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw err;
  }
}

const AUDIO_EXTENSIONS = new Set([".mp3", ".wav", ".m4a", ".aac", ".ogg"]);

export async function listAudioFiles(): Promise<string[]> {
  try {
    const files = await fs.readdir(audioDir());
    return files.filter((f) => AUDIO_EXTENSIONS.has(path.extname(f).toLowerCase())).sort();
  } catch {
    return [];
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx vitest run src/server/services/storyboard-store.test.ts`
Expected: all PASS. (Note the tests import `listStoryboards` etc. — the exported dir helpers are functions `storyboardsDir()`/`audioDir()`, evaluated per call so the env override works.)

- [ ] **Step 5: Create the routes**

Create `src/server/routes/storyboards.ts`:

```typescript
import { Router } from "express";
import {
  listStoryboards,
  getStoryboard,
  saveStoryboard,
  deleteStoryboard,
  listAudioFiles,
} from "../services/storyboard-store.js";
import { createEmptyStoryboard } from "../../shared/storyboard-types.js";
import type { Storyboard } from "../../shared/storyboard-types.js";

const router = Router();

// NOTE: register static paths BEFORE "/:id" so they aren't captured as ids.
router.get("/meta/audio-files", async (_req, res) => {
  try {
    res.json(await listAudioFiles());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/", async (_req, res) => {
  try {
    res.json(await listStoryboards());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/", async (req, res) => {
  try {
    const { name, conferenceId } = req.body as { name?: string; conferenceId?: string };
    if (!name) {
      res.status(400).json({ error: "Missing name" });
      return;
    }
    const sb = createEmptyStoryboard(name, conferenceId ?? "");
    await saveStoryboard(sb);
    res.status(201).json(sb);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const sb = await getStoryboard(req.params.id);
    if (!sb) {
      res.status(404).json({ error: "Storyboard not found" });
      return;
    }
    res.json(sb);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const existing = await getStoryboard(req.params.id);
    if (!existing) {
      res.status(404).json({ error: "Storyboard not found" });
      return;
    }
    const sb = req.body as Storyboard;
    if (sb.id !== req.params.id) {
      res.status(400).json({ error: "Storyboard id mismatch" });
      return;
    }
    await saveStoryboard(sb);
    res.json(sb);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const deleted = await deleteStoryboard(req.params.id);
    if (!deleted) {
      res.status(404).json({ error: "Storyboard not found" });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
```

- [ ] **Step 6: Mount router and audio static serving**

In `src/server/index.ts`, add after the `outputsRouter` import:

```typescript
import storyboardsRouter from "./routes/storyboards.js";
```

After `app.use("/api/outputs", outputsRouter);`:

```typescript
app.use("/api/storyboards", storyboardsRouter);
```

After the existing `/assets` static mount:

```typescript
// Serve user-provided soundtracks
app.use("/audio", express.static(path.resolve("audio")));
```

- [ ] **Step 7: Verify against the running server**

`tsx watch` reloads automatically. Run:

```bash
curl -s -X POST http://localhost:4001/api/storyboards -H 'Content-Type: application/json' -d '{"name":"smoke-test"}'
curl -s http://localhost:4001/api/storyboards
curl -s http://localhost:4001/api/storyboards/meta/audio-files
```

Expected: 201 JSON storyboard with `sb_` id; list containing it; `[]` for audio. Then delete it:

```bash
curl -s -X DELETE http://localhost:4001/api/storyboards/<id-from-above>
```

Expected: `{"ok":true}`. Finally `npm run typecheck` + `npx vitest run` — both pass.

---

### Task 4: fal.ai generators and generation endpoints

**Files:**
- Create: `src/pipeline/generators/types.ts`
- Create: `src/pipeline/generators/fal.ts`
- Create: `src/server/services/generation-queue.ts`
- Modify: `src/server/routes/storyboards.ts`

**Interfaces:**
- Consumes: store functions from Task 3; `Scene`, `Storyboard`, `GenerationJob` from shared types.
- Produces: `generateSceneImage(storyboard, scene): Promise<string>` and `generateSceneVideo(storyboard, scene): Promise<string>` (return path relative to `assets/`); `enqueueGeneration(storyboardId, sceneId, kind): GenerationJob`, `listGenerationJobs(): GenerationJob[]`.
- Produces (HTTP): `POST /api/storyboards/:id/scenes/:sceneId/generate-image`, `POST .../generate-video`, `POST /api/storyboards/:id/generate-all`, `GET /api/storyboards/meta/generation-jobs`. On completion the queue writes `generatedImagePath`/`generatedVideoPath` back into the storyboard JSON.

- [ ] **Step 1: Generator interfaces and config**

Create `src/pipeline/generators/types.ts`:

```typescript
export interface ImageGenOptions {
  prompt: string;
  width: number;
  height: number;
}

export interface VideoGenOptions {
  prompt: string;
  referenceImagePath: string; // absolute path to the scene still
  durationSeconds: number;    // 3-5s clips
}

export interface ImageGenerator {
  generateImage(options: ImageGenOptions): Promise<Buffer>;
}

export interface VideoGenerator {
  generateVideo(options: VideoGenOptions): Promise<Buffer>;
}

// Model IDs are config, not code — override via env to swap providers/models.
export const GENERATION_CONFIG = {
  imageModel: process.env.FAL_IMAGE_MODEL ?? "fal-ai/bytedance/seedream/v4/text-to-image",
  videoModel: process.env.FAL_VIDEO_MODEL ?? "bytedance/seedance-2.0/image-to-video",
};
```

- [ ] **Step 2: fal adapter**

Create `src/pipeline/generators/fal.ts`:

```typescript
import { fal } from "@fal-ai/client";
import fs from "fs/promises";
import { GENERATION_CONFIG } from "./types.js";
import type {
  ImageGenerator,
  VideoGenerator,
  ImageGenOptions,
  VideoGenOptions,
} from "./types.js";

let configured = false;
function ensureConfigured(): void {
  if (configured) return;
  const key = process.env.FAL_KEY;
  if (!key) throw new Error("FAL_KEY is not set in the environment");
  fal.config({ credentials: key });
  configured = true;
}

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to download generated asset: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Extract the first media URL from a fal result, tolerating model-specific shapes. */
function firstMediaUrl(data: unknown): string {
  const d = data as {
    images?: Array<{ url?: string }>;
    image?: { url?: string };
    video?: { url?: string };
  };
  const url = d?.images?.[0]?.url ?? d?.image?.url ?? d?.video?.url;
  if (!url) throw new Error(`Unexpected fal result shape: ${JSON.stringify(data).slice(0, 500)}`);
  return url;
}

export class FalGenerator implements ImageGenerator, VideoGenerator {
  async generateImage(options: ImageGenOptions): Promise<Buffer> {
    ensureConfigured();
    const result = await fal.subscribe(GENERATION_CONFIG.imageModel, {
      input: {
        prompt: options.prompt,
        image_size: { width: options.width, height: options.height },
      },
    });
    return download(firstMediaUrl(result.data));
  }

  async generateVideo(options: VideoGenOptions): Promise<Buffer> {
    ensureConfigured();
    const imageBuffer = await fs.readFile(options.referenceImagePath);
    const uploaded = await fal.storage.upload(
      new Blob([new Uint8Array(imageBuffer)], { type: "image/png" })
    );
    const result = await fal.subscribe(GENERATION_CONFIG.videoModel, {
      input: {
        prompt: options.prompt,
        image_url: uploaded,
        duration: options.durationSeconds,
      },
    });
    return download(firstMediaUrl(result.data));
  }
}
```

Note for the implementer: if `fal.subscribe` fails with a validation error naming an unknown input field or model id, check the current schema with `curl -s https://fal.ai/api/models?keywords=seedance` or the model page (`https://fal.ai/models/<model-id>/api`) and adjust the `input` object / default model id — the adapter boundary is the only place that changes.

- [ ] **Step 3: Generation queue**

Create `src/server/services/generation-queue.ts` (same in-memory pattern as `render-queue.ts`):

```typescript
import path from "path";
import { FalGenerator } from "../../pipeline/generators/fal.js";
import { writeFile, getAbsolutePath } from "./storage.js";
import { getStoryboard, saveStoryboard } from "./storyboard-store.js";
import type { GenerationJob, Scene, Storyboard } from "../../shared/storyboard-types.js";

const jobs: Map<string, GenerationJob> = new Map();
let processing = false;
const generator = new FalGenerator();

function buildPrompt(storyboard: Storyboard, scene: Scene): string {
  const theme = storyboard.themeConfig;
  const parts = [
    scene.description,
    scene.style,
    theme.posterStyle.name && `${theme.posterStyle.name} style`,
    theme.posterStyle.mood,
    theme.posterStyle.referenceArtists.length > 0 &&
      `in the style of ${theme.posterStyle.referenceArtists.join(", ")}`,
  ];
  return parts.filter(Boolean).join(", ");
}

export function enqueueGeneration(
  storyboardId: string,
  sceneId: string,
  kind: "image" | "video"
): GenerationJob {
  const job: GenerationJob = {
    id: `gen_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    storyboardId,
    sceneId,
    kind,
    status: "queued",
    resultPath: null,
    error: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
  jobs.set(job.id, job);
  processQueue();
  return job;
}

export function listGenerationJobs(): GenerationJob[] {
  return Array.from(jobs.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

async function processQueue(): Promise<void> {
  if (processing) return;
  processing = true;
  try {
    while (true) {
      const next = Array.from(jobs.values()).find((j) => j.status === "queued");
      if (!next) break;
      next.status = "running";
      try {
        next.resultPath = await runJob(next);
        next.status = "complete";
      } catch (err) {
        next.status = "failed";
        next.error = err instanceof Error ? err.message : String(err);
      }
      next.completedAt = new Date().toISOString();
    }
  } finally {
    processing = false;
  }
}

async function runJob(job: GenerationJob): Promise<string> {
  const storyboard = await getStoryboard(job.storyboardId);
  if (!storyboard) throw new Error(`Storyboard ${job.storyboardId} not found`);
  const scene = storyboard.scenes.find((s) => s.id === job.sceneId);
  if (!scene) throw new Error(`Scene ${job.sceneId} not found`);

  const prompt = buildPrompt(storyboard, scene);
  const stamp = Date.now();

  if (job.kind === "image") {
    const buffer = await generator.generateImage({ prompt, width: 1920, height: 1080 });
    const relPath = path.join("generated", "images", `${storyboard.id}-${scene.id}-${stamp}.png`);
    await writeFile(relPath, buffer);
    scene.generatedImagePath = relPath;
  } else {
    if (!scene.generatedImagePath) {
      throw new Error("Generate an image for this scene first — video uses it as the reference frame");
    }
    const buffer = await generator.generateVideo({
      prompt,
      referenceImagePath: getAbsolutePath(scene.generatedImagePath),
      durationSeconds: Math.min(5, Math.max(3, Math.round(scene.durationMs / 1000))),
    });
    const relPath = path.join("generated", "video", `${storyboard.id}-${scene.id}-${stamp}.mp4`);
    await writeFile(relPath, buffer);
    scene.generatedVideoPath = relPath;
  }

  // Re-read before writing back to avoid clobbering edits made while generating.
  const fresh = await getStoryboard(job.storyboardId);
  if (fresh) {
    const freshScene = fresh.scenes.find((s) => s.id === job.sceneId);
    if (freshScene) {
      if (job.kind === "image") freshScene.generatedImagePath = scene.generatedImagePath;
      else freshScene.generatedVideoPath = scene.generatedVideoPath;
      await saveStoryboard(fresh);
    }
  }
  return job.kind === "image" ? scene.generatedImagePath! : scene.generatedVideoPath!;
}
```

- [ ] **Step 4: Generation endpoints**

In `src/server/routes/storyboards.ts`, add the import:

```typescript
import { enqueueGeneration, listGenerationJobs } from "../services/generation-queue.js";
```

Add BEFORE the `/:id` route (alongside `/meta/audio-files`):

```typescript
router.get("/meta/generation-jobs", (_req, res) => {
  try {
    res.json(listGenerationJobs());
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
```

Add after the DELETE route:

```typescript
router.post("/:id/scenes/:sceneId/generate-image", async (req, res) => {
  try {
    const sb = await getStoryboard(req.params.id);
    if (!sb || !sb.scenes.some((s) => s.id === req.params.sceneId)) {
      res.status(404).json({ error: "Storyboard or scene not found" });
      return;
    }
    res.status(201).json(enqueueGeneration(req.params.id, req.params.sceneId, "image"));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/scenes/:sceneId/generate-video", async (req, res) => {
  try {
    const sb = await getStoryboard(req.params.id);
    if (!sb || !sb.scenes.some((s) => s.id === req.params.sceneId)) {
      res.status(404).json({ error: "Storyboard or scene not found" });
      return;
    }
    res.status(201).json(enqueueGeneration(req.params.id, req.params.sceneId, "video"));
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/:id/generate-all", async (req, res) => {
  try {
    const sb = await getStoryboard(req.params.id);
    if (!sb) {
      res.status(404).json({ error: "Storyboard not found" });
      return;
    }
    const created = sb.scenes
      .filter((s) => !s.generatedImagePath)
      .map((s) => enqueueGeneration(sb.id, s.id, "image"));
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});
```

- [ ] **Step 5: Verify (no real API calls)**

```bash
npm run typecheck
npx vitest run
curl -s http://localhost:4001/api/storyboards/meta/generation-jobs
```

Expected: typecheck + tests pass; jobs endpoint returns `[]`. Do NOT trigger a real generation here — that's Task 7's smoke test.

---

### Task 5: StoryboardVideo Remotion composition

**Files:**
- Create: `src/remotion/compositions/StoryboardVideo.tsx`
- Modify: `src/remotion/Root.tsx`

**Interfaces:**
- Consumes: `computeSceneFrames`, `totalDurationInFrames` from `src/remotion/lib/storyboard-timing.js`; `Storyboard` type; `KenBurns` component; `FORMAT_DIMENSIONS`, `DEFAULT_FPS` from `src/remotion/lib/types.js`.
- Produces: `StoryboardVideoProps = { storyboard: Storyboard; assetBaseUrl: string }`; compositions registered as `storyboard-landscape`, `storyboard-portrait`, `storyboard-square`, with `calculateMetadata` deriving duration from the storyboard. Task 6 (dashboard preview/render) uses these ids and props.
- Asset URL convention: generated paths are relative to `assets/` and served at `{assetBaseUrl}/assets/{path}`; audio at `{assetBaseUrl}/audio/{file}`. `assetBaseUrl` defaults to `http://localhost:4001`.

- [ ] **Step 1: Create the composition**

Create `src/remotion/compositions/StoryboardVideo.tsx`:

```tsx
import React from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { KenBurns } from "../components/KenBurns.js";
import { computeSceneFrames } from "../lib/storyboard-timing.js";
import type { SceneFrameRange } from "../lib/storyboard-timing.js";
import type { Storyboard, Scene, SceneTransition } from "../../shared/storyboard-types.js";

export interface StoryboardVideoProps {
  storyboard: Storyboard;
  assetBaseUrl: string;
}

const TRANSITION_FRAMES = 15;

const SceneTransitionWrapper: React.FC<{
  transition: SceneTransition;
  children: React.ReactNode;
}> = ({ transition, children }) => {
  const frame = useCurrentFrame(); // frame within this scene's Sequence
  const t = interpolate(frame, [0, TRANSITION_FRAMES], [0, 1], {
    extrapolateRight: "clamp",
  });

  let style: React.CSSProperties = {};
  if (transition === "crossfade") {
    style = { opacity: t };
  } else if (transition === "wipe") {
    style = { clipPath: `inset(0 ${(1 - t) * 100}% 0 0)` };
  } else if (transition === "zoom") {
    style = { opacity: t, transform: `scale(${1.3 - 0.3 * t})` };
  }
  return <AbsoluteFill style={style}>{children}</AbsoluteFill>;
};

const SceneContent: React.FC<{
  scene: Scene;
  durationInFrames: number;
  assetBaseUrl: string;
  background: string;
}> = ({ scene, durationInFrames, assetBaseUrl, background }) => {
  const assetUrl = (rel: string) => `${assetBaseUrl}/assets/${rel}`;

  if (scene.useVideo && scene.generatedVideoPath) {
    return (
      <OffthreadVideo
        src={assetUrl(scene.generatedVideoPath)}
        muted
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    );
  }
  if (scene.generatedImagePath) {
    return (
      <KenBurns src={assetUrl(scene.generatedImagePath)} durationInFrames={durationInFrames} />
    );
  }
  return (
    <AbsoluteFill
      style={{
        background,
        color: "#666",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "Inter, sans-serif",
        fontSize: 36,
        padding: 80,
        textAlign: "center",
      }}
    >
      {scene.description || "Empty scene"}
    </AbsoluteFill>
  );
};

export const StoryboardVideo: React.FC<StoryboardVideoProps> = ({
  storyboard,
  assetBaseUrl,
}) => {
  const ranges: SceneFrameRange[] = computeSceneFrames(
    storyboard.scenes,
    storyboard.audioCues,
    30
  );
  const ordered = [...storyboard.scenes].sort((a, b) => a.order - b.order);
  const background = storyboard.themeConfig.colors.background;

  return (
    <AbsoluteFill style={{ background }}>
      {ordered.map((scene, i) => {
        const range = ranges[i];
        if (!range) return null;
        // Non-cut transitions overlap the previous scene by TRANSITION_FRAMES.
        const overlap = scene.transition !== "cut" && i > 0 ? TRANSITION_FRAMES : 0;
        return (
          <Sequence
            key={scene.id}
            from={range.startFrame - overlap}
            durationInFrames={range.durationInFrames + overlap}
          >
            <SceneTransitionWrapper transition={i === 0 ? "cut" : scene.transition}>
              <SceneContent
                scene={scene}
                durationInFrames={range.durationInFrames + overlap}
                assetBaseUrl={assetBaseUrl}
                background={background}
              />
            </SceneTransitionWrapper>
          </Sequence>
        );
      })}
      {storyboard.audioTrackPath ? (
        <Audio src={`${assetBaseUrl}/audio/${storyboard.audioTrackPath}`} />
      ) : null}
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Register in Root.tsx**

In `src/remotion/Root.tsx`, add imports:

```typescript
import { StoryboardVideo } from "./compositions/StoryboardVideo.js";
import type { StoryboardVideoProps } from "./compositions/StoryboardVideo.js";
import { computeSceneFrames, totalDurationInFrames } from "./lib/storyboard-timing.js";
import { createEmptyStoryboard } from "../shared/storyboard-types.js";
```

Add inside the `<>...</>` in `RemotionRoot`, after the existing `formats.map` block:

```tsx
{formats.map((format) => {
  const dims = FORMAT_DIMENSIONS[format];
  return (
    <Composition
      key={`storyboard-${format}`}
      id={`storyboard-${format}`}
      component={StoryboardVideo as any}
      durationInFrames={30}
      fps={DEFAULT_FPS}
      width={dims.width}
      height={dims.height}
      defaultProps={{
        storyboard: createEmptyStoryboard("Preview", "preview"),
        assetBaseUrl: "http://localhost:4001",
      }}
      calculateMetadata={({ props }) => {
        const p = props as unknown as StoryboardVideoProps;
        const ranges = computeSceneFrames(
          p.storyboard.scenes,
          p.storyboard.audioCues,
          DEFAULT_FPS
        );
        return { durationInFrames: totalDurationInFrames(ranges) };
      }}
    />
  );
})}
```

- [ ] **Step 3: Verify**

Run: `npm run typecheck` — exit 0. Then confirm the composition registers by listing compositions:

```bash
npx remotion compositions src/remotion/index.ts 2>/dev/null | grep storyboard
```

Expected: `storyboard-landscape`, `storyboard-portrait`, `storyboard-square` listed.

---

### Task 6: Storyboards dashboard page

**Files:**
- Create: `src/web/pages/Storyboards.tsx`
- Modify: `src/web/App.tsx`

**Interfaces:**
- Consumes: all `/api/storyboards` endpoints from Tasks 3–4; `StoryboardVideo` component + `StoryboardVideoProps` for the Remotion Player preview; shared storyboard types and helpers.
- Produces: route `/storyboards` in the dashboard nav.

- [ ] **Step 1: Create the page**

Create `src/web/pages/Storyboards.tsx`. Full requirements — implement all of these; follow the fetch/poll/inline-style patterns used in the existing pages (read `src/web/pages/RenderPreview.tsx` and `OutputLibrary.tsx` first and mirror their conventions):

```tsx
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Player } from "@remotion/player";
import { StoryboardVideo } from "../../remotion/compositions/StoryboardVideo.js";
import { computeSceneFrames, totalDurationInFrames } from "../../remotion/lib/storyboard-timing.js";
import {
  createEmptyScene,
  type Storyboard,
  type Scene,
  type GenerationJob,
  type SceneTransition,
} from "../../shared/storyboard-types.js";

const TRANSITIONS: SceneTransition[] = ["cut", "crossfade", "wipe", "zoom"];
const ASSET_BASE = ""; // same-origin via Vite proxy: /assets and /audio hit the API server

// -- API helpers ------------------------------------------------------------

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({})) as any).error ?? res.statusText);
  return res.json();
}

// -- Page -------------------------------------------------------------------

export const Storyboards: React.FC = () => {
  const [storyboards, setStoryboards] = useState<Storyboard[]>([]);
  const [selected, setSelected] = useState<Storyboard | null>(null);
  const [audioFiles, setAudioFiles] = useState<string[]>([]);
  const [jobs, setJobs] = useState<GenerationJob[]>([]);
  const [newName, setNewName] = useState("");
  const audioRef = useRef<HTMLAudioElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>();

  const refresh = useCallback(async () => {
    setStoryboards(await api<Storyboard[]>("/api/storyboards"));
    setAudioFiles(await api<string[]>("/api/storyboards/meta/audio-files"));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Poll generation jobs while any are active; refresh the selected storyboard
  // when a job completes so generated thumbnails appear.
  useEffect(() => {
    const interval = setInterval(async () => {
      const js = await api<GenerationJob[]>("/api/storyboards/meta/generation-jobs");
      const hadActive = jobs.some((j) => j.status === "queued" || j.status === "running");
      const hasActive = js.some((j) => j.status === "queued" || j.status === "running");
      setJobs(js);
      if (hadActive && !hasActive && selected) {
        setSelected(await api<Storyboard>(`/api/storyboards/${selected.id}`));
      }
    }, 2000);
    return () => clearInterval(interval);
  }, [jobs, selected]);

  // Debounced autosave of the selected storyboard.
  const update = (sb: Storyboard) => {
    setSelected(sb);
    setStoryboards((all) => all.map((s) => (s.id === sb.id ? sb : s)));
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api(`/api/storyboards/${sb.id}`, { method: "PUT", body: JSON.stringify(sb) });
    }, 600);
  };

  const updateScene = (sceneId: string, patch: Partial<Scene>) => {
    if (!selected) return;
    update({
      ...selected,
      scenes: selected.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s)),
    });
  };

  const jobFor = (sceneId: string, kind: "image" | "video") =>
    jobs.find(
      (j) =>
        j.sceneId === sceneId &&
        j.kind === kind &&
        (j.status === "queued" || j.status === "running")
    );

  // ... render: three sections laid out with the same inline-style conventions
  // as the other pages (dark background, #FFDC47 accents):
  //
  // 1. Storyboard list sidebar: one button per storyboard; "New storyboard"
  //    input + create button (POST /api/storyboards {name}); delete button per
  //    row (DELETE, confirm() first).
  //
  // 2. Editor (when selected):
  //    - Scene strip: horizontally scrollable cards, one per scene, showing
  //      thumbnail (<img src={`/assets/${scene.generatedImagePath}`}> when
  //      present, else a placeholder div), description <textarea>, style
  //      <input>, durationMs <input type="number">, transition <select> over
  //      TRANSITIONS, useVideo <input type="checkbox">, order up/down buttons
  //      (swap `order` values with neighbor), delete-scene button, and:
  //        * "Generate image" button -> POST .../scenes/{id}/generate-image,
  //          disabled with spinner text while jobFor(id,'image') is active;
  //          shows failed job error text in red if the latest job failed.
  //        * "Generate video" button (only when useVideo) -> .../generate-video,
  //          disabled unless generatedImagePath exists.
  //      "Add scene" button appends createEmptyScene(scenes.length).
  //      "Generate all images" button -> POST .../generate-all.
  //    - Audio panel: <select> over audioFiles bound to audioTrackPath;
  //      <audio controls ref={audioRef} src={`/audio/${audioTrackPath}`}>;
  //      "Add cue at playhead" button pushes
  //      { timestampMs: Math.round(audioRef.current.currentTime * 1000),
  //        label: "beat" } into audioCues (kept sorted); cue list with
  //      per-cue delete buttons and editable label <input>.
  //
  // 3. Preview + render:
  //    - <Player component={StoryboardVideo}
  //        inputProps={{ storyboard: selected, assetBaseUrl: ASSET_BASE }}
  //        durationInFrames={totalDurationInFrames(computeSceneFrames(
  //          selected.scenes, selected.audioCues, 30))}
  //        fps={30} compositionWidth={1920} compositionHeight={1080}
  //        style={{ width: "100%" }} controls />
  //    - Format <select> (landscape/portrait/square) + "Render" button ->
  //      POST /api/jobs { compositionId: `storyboard-${format}`,
  //        props: { storyboard: selected, assetBaseUrl: "http://localhost:4001" },
  //        format } — render jobs then appear in the existing Outputs page.
  return /* JSX per the comment above */;
};
```

The comment block above is the full behavioral spec for the JSX — write it out completely (expect ~250-350 lines total). Key correctness points: the Player's `durationInFrames` must be recomputed from the current storyboard state (minimum 1); render jobs must send `assetBaseUrl: "http://localhost:4001"` (absolute — the server-side Remotion renderer can't use same-origin paths) while the in-browser Player uses `ASSET_BASE` (same-origin, proxied).

- [ ] **Step 2: Add the route**

In `src/web/App.tsx`:

```typescript
import { Storyboards } from "./pages/Storyboards.js";
```

Add `{ path: "/storyboards", label: "Storyboards" }` to `navItems` and `<Route path="/storyboards" element={<Storyboards />} />` to the routes.

- [ ] **Step 3: Verify**

`npm run typecheck` — exit 0. Then:

```bash
curl -s http://localhost:3001/storyboards | grep -o '<title>[^<]*</title>'
```

Expected: the dashboard HTML loads (Vite serves the SPA shell for any route). Report to the main agent that manual browser verification of the page is needed.

---

### Task 7: End-to-end smoke test

**Files:** none created (throwaway test data cleaned up at the end).

**Interfaces:** consumes everything from Tasks 1–6.

- [ ] **Step 1: Full verification suite**

```bash
npm run typecheck
npx vitest run
```

Expected: both exit 0.

- [ ] **Step 2: Create a real storyboard via API**

```bash
curl -s -X POST http://localhost:4001/api/storyboards -H 'Content-Type: application/json' -d '{"name":"e2e-smoke"}'
```

Save the returned id as `$SB`. Fetch it, add one scene via PUT (take the JSON from GET, insert into `scenes` a scene object matching `createEmptyScene` shape with `"id": "sc_smoke1"`, `"order": 0`, `"description": "a glowing particle accelerator ring at night, aerial view"`, `"style": "cinematic, neon"`, `"durationMs": 4000`, and the other defaults), PUT it back. Expected: 200 with the scene present.

- [ ] **Step 3: ONE real image generation (costs ~$0.03)**

```bash
curl -s -X POST http://localhost:4001/api/storyboards/$SB/scenes/sc_smoke1/generate-image
```

Poll `GET /api/storyboards/meta/generation-jobs` every ~3s until the job is `complete` or `failed` (use a shell loop with `sleep 3`, timeout after ~2 minutes). If `failed` with a model/input validation error: fix the fal adapter input shape or default model id per the note in Task 4 Step 2, and retry once. Expected: `complete`, `resultPath` like `generated/images/sb_..-sc_smoke1-..png`, and:

```bash
curl -s -o /dev/null -w "%{http_code}" "http://localhost:4001/assets/<resultPath>"
```

returns 200, and `GET /api/storyboards/$SB` shows `generatedImagePath` set on the scene.

- [ ] **Step 4: Render the smoke storyboard (no AI video — Ken Burns still only)**

```bash
curl -s -X POST http://localhost:4001/api/jobs -H 'Content-Type: application/json' \
  -d "{\"compositionId\":\"storyboard-landscape\",\"props\":{\"storyboard\":$(curl -s http://localhost:4001/api/storyboards/$SB),\"assetBaseUrl\":\"http://localhost:4001\"},\"format\":\"landscape\"}"
```

Poll `GET /api/jobs/<jobId>` until `complete` (bundling takes a minute on first render). Expected: `outputPath` set, file exists, `ffprobe` (or `ls -la`) shows a ~4s mp4.

- [ ] **Step 5: Clean up**

```bash
curl -s -X DELETE http://localhost:4001/api/storyboards/$SB
```

Keep the generated image and rendered mp4 (they're gitignored) as evidence; report their paths.
