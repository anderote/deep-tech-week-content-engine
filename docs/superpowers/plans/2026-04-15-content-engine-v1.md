# Content Engine v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a working content engine that pulls conference assets from Supabase and renders 10-15s event intro videos using Remotion, with a React web dashboard for browsing assets and previewing/rendering compositions.

**Architecture:** Express API server + Remotion compositions + React dashboard. The pipeline reads from the shared Deep Tech Week Supabase database (read-only), downloads assets locally, and renders video via Remotion's server-side `renderMedia()`. The React dashboard embeds Remotion's `<Player>` component for previews and provides an asset browser and job runner.

**Tech Stack:** TypeScript, React, Remotion, Express, Supabase JS client, Sharp, Vite (dashboard build)

**Sibling project:** The conference platform lives at `../deep-tech-week/`. The `@dtw/types` package is at `../deep-tech-week/packages/types/`. Supabase credentials come from the conference platform's environment.

---

## File Structure

```
deep-tech-week-content-engine/
├── package.json
├── tsconfig.json
├── tsconfig.node.json
├── .env                          # Supabase URL + service role key
├── .gitignore
├── src/
│   ├── server/
│   │   ├── index.ts              # Express app entry point
│   │   ├── routes/
│   │   │   ├── assets.ts         # GET /api/assets — browse conferences, events, artwork
│   │   │   ├── jobs.ts           # POST/GET /api/jobs — trigger and monitor renders
│   │   │   └── outputs.ts        # GET /api/outputs — browse rendered files
│   │   └── services/
│   │       ├── supabase.ts       # Supabase client init
│   │       ├── asset-pipeline.ts # Fetch + cache assets from Supabase
│   │       ├── render-queue.ts   # Job queue for Remotion renders
│   │       └── storage.ts        # Local filesystem storage provider
│   ├── remotion/
│   │   ├── index.ts              # Remotion entry — registers all compositions
│   │   ├── Root.tsx              # Remotion <Composition> registrations
│   │   ├── compositions/
│   │   │   └── EventIntro.tsx    # 10-15s event intro composition
│   │   ├── components/
│   │   │   ├── KenBurns.tsx      # Ken-burns zoom/pan on static image
│   │   │   ├── TextReveal.tsx    # Animated text entrance
│   │   │   └── Branded.tsx       # Conference branding overlay (logo, colors)
│   │   └── lib/
│   │       ├── types.ts          # Composition prop types, ThemeConfig
│   │       └── presets.ts        # Motion timing presets, easing functions
│   ├── web/
│   │   ├── index.html            # Vite entry HTML
│   │   ├── main.tsx              # React app mount
│   │   ├── App.tsx               # Router + layout
│   │   └── pages/
│   │       ├── AssetBrowser.tsx   # Browse conferences → events → artwork
│   │       ├── RenderPreview.tsx  # Remotion Player preview + render trigger
│   │       └── OutputLibrary.tsx  # Browse rendered videos
│   └── shared/
│       └── api-types.ts          # Request/response types shared between server + web
├── assets/                       # Git-ignored local asset storage
│   ├── source/
│   └── output/
├── audio/                        # User-provided soundtracks
├── remotion.config.ts            # Remotion CLI config
└── vite.config.ts                # Vite config for dashboard build
```

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `tsconfig.node.json`
- Create: `.gitignore`
- Create: `.env`
- Create: `remotion.config.ts`

- [ ] **Step 1: Initialize package.json**

```json
{
  "name": "deep-tech-week-content-engine",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/server/index.ts",
    "dev:studio": "remotion studio src/remotion/index.ts",
    "dev:web": "vite",
    "build:web": "vite build",
    "start": "tsx src/server/index.ts",
    "typecheck": "tsc --noEmit"
  }
}
```

Run:
```bash
cd /Users/andrewcote/Documents/software/deep-tech-week-content-engine
# Write package.json (use Write tool), then:
npm install remotion @remotion/cli @remotion/player @remotion/renderer @remotion/bundler react react-dom express sharp @supabase/supabase-js dotenv
npm install --save-dev typescript @types/react @types/react-dom @types/express @types/node tsx vite @vitejs/plugin-react react-router-dom
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "outDir": "dist",
    "rootDir": "src",
    "declaration": true,
    "resolveJsonModule": true,
    "paths": {
      "@dtw/types": ["../deep-tech-week/packages/types/src/index.ts"]
    }
  },
  "include": ["src/**/*", "remotion.config.ts"],
  "exclude": ["node_modules", "dist", "assets"]
}
```

- [ ] **Step 3: Create tsconfig.node.json** (for Vite config)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "allowSyntheticDefaultImports": true,
    "strict": true
  },
  "include": ["vite.config.ts"]
}
```

- [ ] **Step 4: Create .gitignore**

```
node_modules/
dist/
assets/source/
assets/output/
.env
.superpowers/
```

- [ ] **Step 5: Create .env with placeholder values**

```
SUPABASE_URL=https://opthpnxhzznsfjqovbes.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key-here
PORT=4000
```

- [ ] **Step 6: Create remotion.config.ts**

```typescript
import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("jpeg");
Config.setOverwriteOutput(true);
```

- [ ] **Step 7: Create vite.config.ts**

```typescript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  root: "src/web",
  build: {
    outDir: "../../dist/web",
  },
  server: {
    port: 3001,
    proxy: {
      "/api": "http://localhost:4000",
    },
  },
});
```

- [ ] **Step 8: Verify setup compiles**

Run: `npx tsc --noEmit`
Expected: No errors (or only missing source file errors since src/ is empty)

- [ ] **Step 9: Commit**

```bash
git add package.json tsconfig.json tsconfig.node.json .gitignore remotion.config.ts vite.config.ts
git commit -m "feat: scaffold project with Remotion, React, Express, Supabase deps"
```

---

## Task 2: Supabase Client & Asset Pipeline

**Files:**
- Create: `src/server/services/supabase.ts`
- Create: `src/server/services/storage.ts`
- Create: `src/server/services/asset-pipeline.ts`
- Create: `src/shared/api-types.ts`

- [ ] **Step 1: Create shared API types**

File: `src/shared/api-types.ts`

```typescript
export interface ConferenceSummary {
  id: string;
  name: string;
  shortName: string;
  city: string;
  year: number;
  startDate: string;
  endDate: string;
  primaryColor: string | null;
  accentHex: string | null;
  bannerUrl: string | null;
  tileImageUrl: string | null;
  posterImageUrl: string | null;
}

export interface EventSummary {
  id: string;
  name: string;
  conferenceId: string;
  description: string | null;
  tagline: string | null;
  startTime: string | null;
  endTime: string | null;
  venue: string | null;
  tileImageUrl: string | null;
  bannerImage: string | null;
  posterImageUrl: string | null;
  imagePaths: {
    square?: string;
    tall?: string;
    wide?: string;
  };
  industryTags: string[];
  stageFocus: string[];
}

export interface SpeakerSummary {
  id: string;
  name: string;
  title: string | null;
  company: string | null;
  imageUrl: string | null;
  tags: string[];
}

export interface PosterSummary {
  id: string;
  title: string;
  artUrl: string | null;
  conferenceId: string | null;
}

export interface PosterStyleSummary {
  id: string;
  label: string;
  imageUrl: string;
  thumbUrl: string;
  movieTitle: string | null;
  artStyle: string | null;
  colorPalette: string[];
  mood: string | null;
  era: string | null;
  genre: string[];
  stylePromptText: string | null;
}

export interface ArtworkSummary {
  id: string;
  conferenceId: string;
  prompt: string | null;
  style: string | null;
  resultUrl: string | null;
  status: string;
}

export interface AssetManifestEntry {
  supabaseId: string;
  table: string;
  remoteUrl: string;
  localPath: string;
  downloadedAt: string;
}

export interface AssetManifest {
  lastUpdated: string;
  entries: AssetManifestEntry[];
}

export interface RenderJob {
  id: string;
  compositionId: string;
  props: Record<string, unknown>;
  format: "landscape" | "portrait" | "square";
  status: "queued" | "rendering" | "complete" | "failed";
  progress: number;
  outputPath: string | null;
  error: string | null;
  createdAt: string;
  completedAt: string | null;
}
```

- [ ] **Step 2: Create Supabase client**

File: `src/server/services/supabase.ts`

```typescript
import { createClient } from "@supabase/supabase-js";
import dotenv from "dotenv";

dotenv.config();

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env");
}

export const supabase = createClient(supabaseUrl, supabaseKey);
```

- [ ] **Step 3: Create local storage provider**

File: `src/server/services/storage.ts`

```typescript
import fs from "fs/promises";
import path from "path";

const ASSETS_DIR = path.resolve("assets");

export async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

export async function writeFile(
  relativePath: string,
  data: Buffer
): Promise<string> {
  const fullPath = path.join(ASSETS_DIR, relativePath);
  await ensureDir(path.dirname(fullPath));
  await fs.writeFile(fullPath, data);
  return fullPath;
}

export async function readFile(relativePath: string): Promise<Buffer> {
  return fs.readFile(path.join(ASSETS_DIR, relativePath));
}

export async function listFiles(prefix: string): Promise<string[]> {
  const dir = path.join(ASSETS_DIR, prefix);
  try {
    const entries = await fs.readdir(dir, { recursive: true });
    return entries
      .filter((e) => typeof e === "string")
      .map((e) => path.join(prefix, e));
  } catch {
    return [];
  }
}

export async function fileExists(relativePath: string): Promise<boolean> {
  try {
    await fs.access(path.join(ASSETS_DIR, relativePath));
    return true;
  } catch {
    return false;
  }
}

export function getAbsolutePath(relativePath: string): string {
  return path.join(ASSETS_DIR, relativePath);
}
```

- [ ] **Step 4: Create asset pipeline**

File: `src/server/services/asset-pipeline.ts`

```typescript
import path from "path";
import fs from "fs/promises";
import { supabase } from "./supabase.js";
import { writeFile, fileExists, getAbsolutePath } from "./storage.js";
import type {
  ConferenceSummary,
  EventSummary,
  SpeakerSummary,
  PosterSummary,
  PosterStyleSummary,
  ArtworkSummary,
  AssetManifest,
  AssetManifestEntry,
} from "../../shared/api-types.js";

const MANIFEST_PATH = path.resolve("assets/manifest.json");

async function loadManifest(): Promise<AssetManifest> {
  try {
    const data = await fs.readFile(MANIFEST_PATH, "utf-8");
    return JSON.parse(data);
  } catch {
    return { lastUpdated: new Date().toISOString(), entries: [] };
  }
}

async function saveManifest(manifest: AssetManifest): Promise<void> {
  await fs.mkdir(path.dirname(MANIFEST_PATH), { recursive: true });
  await fs.writeFile(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
}

async function downloadImage(
  url: string,
  localRelPath: string,
  manifest: AssetManifest,
  table: string,
  supabaseId: string
): Promise<string> {
  const alreadyCached = manifest.entries.find(
    (e) => e.remoteUrl === url && e.table === table
  );
  if (alreadyCached && (await fileExists(alreadyCached.localPath))) {
    return getAbsolutePath(alreadyCached.localPath);
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download ${url}: ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  const fullPath = await writeFile(localRelPath, buffer);

  const entry: AssetManifestEntry = {
    supabaseId,
    table,
    remoteUrl: url,
    localPath: localRelPath,
    downloadedAt: new Date().toISOString(),
  };
  manifest.entries = manifest.entries.filter((e) => e.remoteUrl !== url);
  manifest.entries.push(entry);

  return fullPath;
}

export async function fetchConferences(): Promise<ConferenceSummary[]> {
  const { data, error } = await supabase
    .from("conferences")
    .select(
      "id, name, slug, short_name, city, year, start_date, end_date, primary_color, accent_hex, banner_url, tile_image_url, poster_image_url"
    )
    .order("year", { ascending: false });

  if (error) throw error;

  return (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.short_name ?? c.slug ?? "",
    city: c.city ?? "",
    year: c.year ?? 0,
    startDate: c.start_date ?? "",
    endDate: c.end_date ?? "",
    primaryColor: c.primary_color,
    accentHex: c.accent_hex,
    bannerUrl: c.banner_url,
    tileImageUrl: c.tile_image_url,
    posterImageUrl: c.poster_image_url,
  }));
}

export async function fetchEvents(
  conferenceId: string
): Promise<EventSummary[]> {
  const { data, error } = await supabase
    .from("events")
    .select(
      "id, name, conference_id, description, tagline, start_time, end_time, venue, tile_image_url, banner_image, poster_image_url, image_square_url, image_tall_url, image_wide_url, industry_tags, stage_focus"
    )
    .eq("conference_id", conferenceId)
    .order("start_time", { ascending: true });

  if (error) throw error;

  return (data ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    conferenceId: e.conference_id,
    description: e.description,
    tagline: e.tagline,
    startTime: e.start_time,
    endTime: e.end_time,
    venue: e.venue,
    tileImageUrl: e.tile_image_url,
    bannerImage: e.banner_image,
    posterImageUrl: e.poster_image_url,
    imagePaths: {
      square: e.image_square_url ?? undefined,
      tall: e.image_tall_url ?? undefined,
      wide: e.image_wide_url ?? undefined,
    },
    industryTags: e.industry_tags ?? [],
    stageFocus: e.stage_focus ?? [],
  }));
}

export async function fetchSpeakers(
  conferenceId: string
): Promise<SpeakerSummary[]> {
  const { data, error } = await supabase
    .from("conference_speakers")
    .select("speaker_id, speakers(id, name, title, company, image_url, tags)")
    .eq("conference_id", conferenceId);

  if (error) throw error;

  return (data ?? [])
    .filter((row) => row.speakers)
    .map((row) => {
      const s = row.speakers as any;
      return {
        id: s.id,
        name: s.name,
        title: s.title,
        company: s.company,
        imageUrl: s.image_url,
        tags: s.tags ?? [],
      };
    });
}

export async function fetchPosters(
  conferenceId: string
): Promise<PosterSummary[]> {
  const { data, error } = await supabase
    .from("posters")
    .select("id, title, art_url, conference_id")
    .eq("conference_id", conferenceId);

  if (error) throw error;

  return (data ?? []).map((p) => ({
    id: p.id,
    title: p.title,
    artUrl: p.art_url,
    conferenceId: p.conference_id,
  }));
}

export async function fetchPosterStyles(): Promise<PosterStyleSummary[]> {
  const { data, error } = await supabase
    .from("poster_styles")
    .select(
      "id, label, image_url, thumb_url, movie_title, art_style, color_palette, mood, era, genre, style_prompt_text"
    )
    .order("sort_order", { ascending: true });

  if (error) throw error;

  return (data ?? []).map((s) => ({
    id: s.id,
    label: s.label,
    imageUrl: s.image_url,
    thumbUrl: s.thumb_url,
    movieTitle: s.movie_title,
    artStyle: s.art_style,
    colorPalette: s.color_palette ?? [],
    mood: s.mood,
    era: s.era,
    genre: s.genre ?? [],
    stylePromptText: s.style_prompt_text,
  }));
}

export async function fetchArtwork(
  conferenceId: string
): Promise<ArtworkSummary[]> {
  const { data, error } = await supabase
    .from("artwork_generations")
    .select("id, conference_id, prompt, style, result_url, status")
    .eq("conference_id", conferenceId)
    .eq("status", "completed");

  if (error) throw error;

  return (data ?? []).map((a) => ({
    id: a.id,
    conferenceId: a.conference_id,
    prompt: a.prompt,
    style: a.style,
    resultUrl: a.result_url,
    status: a.status,
  }));
}

export async function syncConferenceAssets(
  conferenceId: string
): Promise<{ downloaded: number; cached: number }> {
  const manifest = await loadManifest();
  let downloaded = 0;
  let cached = 0;

  const events = await fetchEvents(conferenceId);
  const posters = await fetchPosters(conferenceId);
  const artwork = await fetchArtwork(conferenceId);
  const speakers = await fetchSpeakers(conferenceId);

  const downloadTasks: Array<{
    url: string;
    path: string;
    table: string;
    id: string;
  }> = [];

  for (const event of events) {
    if (event.tileImageUrl) {
      downloadTasks.push({
        url: event.tileImageUrl,
        path: `source/events/${event.id}/tile${extFromUrl(event.tileImageUrl)}`,
        table: "events",
        id: event.id,
      });
    }
    if (event.posterImageUrl) {
      downloadTasks.push({
        url: event.posterImageUrl,
        path: `source/events/${event.id}/poster${extFromUrl(event.posterImageUrl)}`,
        table: "events",
        id: event.id,
      });
    }
  }

  for (const poster of posters) {
    if (poster.artUrl) {
      downloadTasks.push({
        url: poster.artUrl,
        path: `source/posters/${poster.id}${extFromUrl(poster.artUrl)}`,
        table: "posters",
        id: poster.id,
      });
    }
  }

  for (const art of artwork) {
    if (art.resultUrl) {
      downloadTasks.push({
        url: art.resultUrl,
        path: `source/artwork/${art.id}${extFromUrl(art.resultUrl)}`,
        table: "artwork_generations",
        id: art.id,
      });
    }
  }

  for (const speaker of speakers) {
    if (speaker.imageUrl) {
      downloadTasks.push({
        url: speaker.imageUrl,
        path: `source/speakers/${speaker.id}${extFromUrl(speaker.imageUrl)}`,
        table: "speakers",
        id: speaker.id,
      });
    }
  }

  for (const task of downloadTasks) {
    const wasCached = manifest.entries.some(
      (e) => e.remoteUrl === task.url
    );
    await downloadImage(task.url, task.path, manifest, task.table, task.id);
    if (wasCached) {
      cached++;
    } else {
      downloaded++;
    }
  }

  manifest.lastUpdated = new Date().toISOString();
  await saveManifest(manifest);

  return { downloaded, cached };
}

function extFromUrl(url: string): string {
  try {
    const pathname = new URL(url).pathname;
    const ext = path.extname(pathname);
    return ext || ".jpg";
  } catch {
    return ".jpg";
  }
}
```

- [ ] **Step 5: Verify types compile**

Run: `npx tsc --noEmit`
Expected: PASS (no type errors)

- [ ] **Step 6: Commit**

```bash
git add src/shared/api-types.ts src/server/services/supabase.ts src/server/services/storage.ts src/server/services/asset-pipeline.ts
git commit -m "feat: add Supabase client, storage provider, and asset pipeline"
```

---

## Task 3: Remotion Types & Motion Presets

**Files:**
- Create: `src/remotion/lib/types.ts`
- Create: `src/remotion/lib/presets.ts`

- [ ] **Step 1: Create composition types and ThemeConfig**

File: `src/remotion/lib/types.ts`

```typescript
export interface ThemeConfig {
  conferenceId: string;
  name: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    text: string;
  };
  typography: {
    headingFont: string;
    bodyFont: string;
  };
  motionStyle: "smooth" | "punchy" | "cinematic" | "minimal";
  posterStyle: {
    name: string;
    referenceArtists: string[];
    mood: string;
  };
  logo?: string;
}

export interface EventIntroProps {
  eventName: string;
  eventTagline?: string;
  eventDate: string;
  eventVenue?: string;
  speakers: Array<{
    name: string;
    title?: string;
    company?: string;
    imagePath?: string;
  }>;
  artworkPath: string;
  theme: ThemeConfig;
  durationInFrames: number;
  fps: number;
}

export type OutputFormat = "landscape" | "portrait" | "square";

export const FORMAT_DIMENSIONS: Record<
  OutputFormat,
  { width: number; height: number }
> = {
  landscape: { width: 1920, height: 1080 },
  portrait: { width: 1080, height: 1920 },
  square: { width: 1080, height: 1080 },
};

export const DEFAULT_FPS = 30;
export const INTRO_DURATION_SECONDS = 12;
```

- [ ] **Step 2: Create motion presets**

File: `src/remotion/lib/presets.ts`

```typescript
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
```

- [ ] **Step 3: Verify types compile**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add src/remotion/lib/types.ts src/remotion/lib/presets.ts
git commit -m "feat: add Remotion composition types and motion presets"
```

---

## Task 4: Remotion Components

**Files:**
- Create: `src/remotion/components/KenBurns.tsx`
- Create: `src/remotion/components/TextReveal.tsx`
- Create: `src/remotion/components/Branded.tsx`

- [ ] **Step 1: Create KenBurns component**

File: `src/remotion/components/KenBurns.tsx`

```tsx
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
```

- [ ] **Step 2: Create TextReveal component**

File: `src/remotion/components/TextReveal.tsx`

```tsx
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
```

- [ ] **Step 3: Create Branded overlay component**

File: `src/remotion/components/Branded.tsx`

```tsx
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
```

- [ ] **Step 4: Verify types compile**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add src/remotion/components/
git commit -m "feat: add KenBurns, TextReveal, and Branded Remotion components"
```

---

## Task 5: Event Intro Composition

**Files:**
- Create: `src/remotion/compositions/EventIntro.tsx`
- Create: `src/remotion/Root.tsx`
- Create: `src/remotion/index.ts`

- [ ] **Step 1: Create EventIntro composition**

File: `src/remotion/compositions/EventIntro.tsx`

```tsx
import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  staticFile,
} from "remotion";
import { KenBurns } from "../components/KenBurns.js";
import { TextReveal } from "../components/TextReveal.js";
import { Branded } from "../components/Branded.js";
import { fadeIn, fadeOut } from "../lib/presets.js";
import type { EventIntroProps } from "../lib/types.js";

export const EventIntro: React.FC<EventIntroProps> = ({
  eventName,
  eventTagline,
  eventDate,
  eventVenue,
  speakers,
  artworkPath,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps } = useVideoConfig();

  // Timeline segments (in frames)
  const artworkStart = 0;
  const textStart = Math.floor(fps * 2); // 2s in
  const speakerStart = Math.floor(fps * 5); // 5s in
  const fadeOutStart = durationInFrames - Math.floor(fps * 1.5); // 1.5s before end

  const globalFadeOut = fadeOut(frame, fadeOutStart, Math.floor(fps * 1.5));

  return (
    <AbsoluteFill style={{ backgroundColor: theme.colors.background }}>
      <div style={{ opacity: globalFadeOut, width: "100%", height: "100%" }}>
        <Branded theme={theme}>
          {/* Background artwork with Ken Burns */}
          <Sequence from={artworkStart} durationInFrames={durationInFrames}>
            <KenBurns
              src={artworkPath}
              durationInFrames={durationInFrames}
              zoomFrom={1.0}
              zoomTo={1.2}
              panX={-30}
              panY={-15}
            />
          </Sequence>

          {/* Event name and tagline */}
          <Sequence from={textStart} durationInFrames={durationInFrames - textStart}>
            <div
              style={{
                position: "absolute",
                bottom: "15%",
                left: "5%",
                right: "5%",
                zIndex: 10,
              }}
            >
              <TextReveal
                text={eventName}
                startFrame={0}
                durationFrames={25}
                fontSize={64}
                color={theme.colors.text}
                fontFamily={theme.typography.headingFont}
                fontWeight={800}
              />
              {eventTagline && (
                <TextReveal
                  text={eventTagline}
                  startFrame={15}
                  durationFrames={20}
                  fontSize={28}
                  color={theme.colors.accent}
                  fontFamily={theme.typography.bodyFont}
                  fontWeight={400}
                  style={{ marginTop: 12 }}
                />
              )}
              <TextReveal
                text={eventDate}
                startFrame={25}
                durationFrames={20}
                fontSize={24}
                color={theme.colors.text}
                fontFamily={theme.typography.bodyFont}
                fontWeight={400}
                style={{ marginTop: 16, opacity: 0.8 }}
              />
              {eventVenue && (
                <TextReveal
                  text={eventVenue}
                  startFrame={30}
                  durationFrames={20}
                  fontSize={20}
                  color={theme.colors.text}
                  fontFamily={theme.typography.bodyFont}
                  fontWeight={400}
                  style={{ marginTop: 4, opacity: 0.6 }}
                />
              )}
            </div>
          </Sequence>

          {/* Speaker callouts */}
          {speakers.length > 0 && (
            <Sequence
              from={speakerStart}
              durationInFrames={durationInFrames - speakerStart}
            >
              <div
                style={{
                  position: "absolute",
                  top: "5%",
                  right: "5%",
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                  zIndex: 10,
                }}
              >
                {speakers.slice(0, 3).map((speaker, i) => {
                  const entryFrame = i * 10;
                  const opacity = fadeIn(frame - speakerStart, entryFrame, 15);
                  return (
                    <div
                      key={speaker.name}
                      style={{
                        opacity,
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        background: `${theme.colors.background}bb`,
                        borderRadius: 8,
                        padding: "8px 16px",
                        borderLeft: `3px solid ${theme.colors.accent}`,
                      }}
                    >
                      {speaker.imagePath && (
                        <img
                          src={speaker.imagePath}
                          style={{
                            width: 48,
                            height: 48,
                            borderRadius: "50%",
                            objectFit: "cover",
                          }}
                        />
                      )}
                      <div>
                        <div
                          style={{
                            fontSize: 18,
                            fontWeight: 600,
                            color: theme.colors.text,
                          }}
                        >
                          {speaker.name}
                        </div>
                        {speaker.company && (
                          <div
                            style={{
                              fontSize: 14,
                              color: theme.colors.text,
                              opacity: 0.7,
                            }}
                          >
                            {speaker.company}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Sequence>
          )}
        </Branded>
      </div>
    </AbsoluteFill>
  );
};
```

- [ ] **Step 2: Create Root.tsx with composition registrations**

File: `src/remotion/Root.tsx`

```tsx
import React from "react";
import { Composition } from "remotion";
import { EventIntro } from "./compositions/EventIntro.js";
import {
  FORMAT_DIMENSIONS,
  DEFAULT_FPS,
  INTRO_DURATION_SECONDS,
} from "./lib/types.js";
import type { EventIntroProps, OutputFormat } from "./lib/types.js";

const defaultTheme: EventIntroProps["theme"] = {
  conferenceId: "preview",
  name: "Deep Tech Week",
  colors: {
    primary: "#FFDC47",
    secondary: "#1a1a2e",
    accent: "#FFDC47",
    background: "#0a0a1a",
    text: "#ffffff",
  },
  typography: {
    headingFont: "Inter, sans-serif",
    bodyFont: "Inter, sans-serif",
  },
  motionStyle: "cinematic",
  posterStyle: {
    name: "Futurist",
    referenceArtists: ["Syd Mead"],
    mood: "visionary",
  },
};

const defaultProps: EventIntroProps = {
  eventName: "The Future of AI Infrastructure",
  eventTagline: "Building the next generation of compute",
  eventDate: "June 15, 2026 • 6:00 PM",
  eventVenue: "The Mint, San Francisco",
  speakers: [
    { name: "Jane Chen", company: "Anthropic", title: "Research Lead" },
    { name: "Alex Rivera", company: "NVIDIA", title: "VP Engineering" },
  ],
  artworkPath: "https://placehold.co/1920x1080/1a1a2e/FFDC47?text=Event+Artwork",
  theme: defaultTheme,
  durationInFrames: INTRO_DURATION_SECONDS * DEFAULT_FPS,
  fps: DEFAULT_FPS,
};

const formats: OutputFormat[] = ["landscape", "portrait", "square"];

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {formats.map((format) => {
        const dims = FORMAT_DIMENSIONS[format];
        return (
          <Composition
            key={`event-intro-${format}`}
            id={`event-intro-${format}`}
            component={EventIntro}
            durationInFrames={INTRO_DURATION_SECONDS * DEFAULT_FPS}
            fps={DEFAULT_FPS}
            width={dims.width}
            height={dims.height}
            defaultProps={defaultProps}
          />
        );
      })}
    </>
  );
};
```

- [ ] **Step 3: Create Remotion entry point**

File: `src/remotion/index.ts`

```typescript
import { registerRoot } from "remotion";
import { RemotionRoot } from "./Root.js";

registerRoot(RemotionRoot);
```

- [ ] **Step 4: Test in Remotion Studio**

Run: `npx remotion studio src/remotion/index.ts`
Expected: Browser opens with Remotion Studio showing `event-intro-landscape`, `event-intro-portrait`, `event-intro-square` compositions. Preview plays with placeholder artwork and default props.

- [ ] **Step 5: Commit**

```bash
git add src/remotion/
git commit -m "feat: add EventIntro composition with Remotion Studio preview"
```

---

## Task 6: Render Engine

**Files:**
- Create: `src/server/services/render-queue.ts`

- [ ] **Step 1: Create render queue service**

File: `src/server/services/render-queue.ts`

```typescript
import path from "path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { ensureDir } from "./storage.js";
import type { RenderJob } from "../../shared/api-types.js";
import type { OutputFormat, EventIntroProps } from "../../remotion/lib/types.js";
import { FORMAT_DIMENSIONS, DEFAULT_FPS, INTRO_DURATION_SECONDS } from "../../remotion/lib/types.js";

let bundleLocation: string | null = null;
const jobs: Map<string, RenderJob> = new Map();
let processing = false;

async function getBundleLocation(): Promise<string> {
  if (bundleLocation) return bundleLocation;

  console.log("Bundling Remotion project...");
  bundleLocation = await bundle({
    entryPoint: path.resolve("src/remotion/index.ts"),
    onProgress: (progress) => {
      if (progress % 25 === 0) console.log(`Bundle progress: ${progress}%`);
    },
  });
  console.log("Bundle complete:", bundleLocation);
  return bundleLocation;
}

function generateJobId(): string {
  return `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createRenderJob(
  compositionId: string,
  props: Record<string, unknown>,
  format: OutputFormat
): RenderJob {
  const job: RenderJob = {
    id: generateJobId(),
    compositionId,
    props,
    format,
    status: "queued",
    progress: 0,
    outputPath: null,
    error: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
  jobs.set(job.id, job);
  processQueue();
  return job;
}

export function getJob(jobId: string): RenderJob | undefined {
  return jobs.get(jobId);
}

export function listJobs(): RenderJob[] {
  return Array.from(jobs.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

async function processQueue(): Promise<void> {
  if (processing) return;
  processing = true;

  try {
    while (true) {
      const nextJob = Array.from(jobs.values()).find(
        (j) => j.status === "queued"
      );
      if (!nextJob) break;

      nextJob.status = "rendering";
      try {
        await renderJob(nextJob);
        nextJob.status = "complete";
        nextJob.completedAt = new Date().toISOString();
      } catch (err) {
        nextJob.status = "failed";
        nextJob.error = err instanceof Error ? err.message : String(err);
        nextJob.completedAt = new Date().toISOString();
      }
    }
  } finally {
    processing = false;
  }
}

async function renderJob(job: RenderJob): Promise<void> {
  const serveUrl = await getBundleLocation();
  const dims = FORMAT_DIMENSIONS[job.format];

  const composition = await selectComposition({
    serveUrl,
    id: job.compositionId,
    inputProps: job.props,
  });

  const outputDir = path.resolve("assets/output");
  await ensureDir(outputDir);

  const outputPath = path.join(
    outputDir,
    `${job.compositionId}-${job.format}-${Date.now()}.mp4`
  );

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outputPath,
    inputProps: job.props,
    onProgress: ({ progress }) => {
      job.progress = Math.round(progress * 100);
    },
  });

  job.outputPath = outputPath;
}

export function invalidateBundle(): void {
  bundleLocation = null;
}
```

- [ ] **Step 2: Verify types compile**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/server/services/render-queue.ts
git commit -m "feat: add Remotion render queue with bundling and job tracking"
```

---

## Task 7: Express API Server

**Files:**
- Create: `src/server/routes/assets.ts`
- Create: `src/server/routes/jobs.ts`
- Create: `src/server/routes/outputs.ts`
- Create: `src/server/index.ts`

- [ ] **Step 1: Create assets routes**

File: `src/server/routes/assets.ts`

```typescript
import { Router } from "express";
import {
  fetchConferences,
  fetchEvents,
  fetchSpeakers,
  fetchPosters,
  fetchPosterStyles,
  fetchArtwork,
  syncConferenceAssets,
} from "../services/asset-pipeline.js";

const router = Router();

router.get("/conferences", async (_req, res) => {
  try {
    const conferences = await fetchConferences();
    res.json(conferences);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/conferences/:id/events", async (req, res) => {
  try {
    const events = await fetchEvents(req.params.id);
    res.json(events);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/conferences/:id/speakers", async (req, res) => {
  try {
    const speakers = await fetchSpeakers(req.params.id);
    res.json(speakers);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/conferences/:id/posters", async (req, res) => {
  try {
    const posters = await fetchPosters(req.params.id);
    res.json(posters);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/conferences/:id/artwork", async (req, res) => {
  try {
    const artwork = await fetchArtwork(req.params.id);
    res.json(artwork);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/poster-styles", async (_req, res) => {
  try {
    const styles = await fetchPosterStyles();
    res.json(styles);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.post("/conferences/:id/sync", async (req, res) => {
  try {
    const result = await syncConferenceAssets(req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
```

- [ ] **Step 2: Create jobs routes**

File: `src/server/routes/jobs.ts`

```typescript
import { Router } from "express";
import { createRenderJob, getJob, listJobs } from "../services/render-queue.js";
import type { OutputFormat } from "../../remotion/lib/types.js";

const router = Router();

router.post("/", async (req, res) => {
  try {
    const { compositionId, props, format } = req.body as {
      compositionId: string;
      props: Record<string, unknown>;
      format: OutputFormat;
    };

    if (!compositionId || !props || !format) {
      res.status(400).json({ error: "Missing compositionId, props, or format" });
      return;
    }

    const job = createRenderJob(compositionId, props, format);
    res.status(201).json(job);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/", async (_req, res) => {
  try {
    const allJobs = listJobs();
    res.json(allJobs);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const job = getJob(req.params.id);
    if (!job) {
      res.status(404).json({ error: "Job not found" });
      return;
    }
    res.json(job);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
```

- [ ] **Step 3: Create outputs routes**

File: `src/server/routes/outputs.ts`

```typescript
import { Router } from "express";
import path from "path";
import { listFiles } from "../services/storage.js";

const router = Router();

router.get("/", async (_req, res) => {
  try {
    const files = await listFiles("output");
    const outputs = files
      .filter((f) => f.endsWith(".mp4") || f.endsWith(".gif"))
      .map((f) => ({
        path: f,
        filename: path.basename(f),
        url: `/api/outputs/file/${encodeURIComponent(f)}`,
      }));
    res.json(outputs);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

router.get("/file/:path(*)", async (req, res) => {
  try {
    const filePath = path.resolve("assets", req.params.path);
    // Ensure the path is within assets/
    if (!filePath.startsWith(path.resolve("assets"))) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }
    res.sendFile(filePath);
  } catch (err) {
    res.status(500).json({ error: String(err) });
  }
});

export default router;
```

- [ ] **Step 4: Create Express server entry point**

File: `src/server/index.ts`

```typescript
import express from "express";
import path from "path";
import dotenv from "dotenv";
import assetsRouter from "./routes/assets.js";
import jobsRouter from "./routes/jobs.js";
import outputsRouter from "./routes/outputs.js";

dotenv.config();

const app = express();
const port = parseInt(process.env.PORT ?? "4000", 10);

app.use(express.json());

// API routes
app.use("/api/assets", assetsRouter);
app.use("/api/jobs", jobsRouter);
app.use("/api/outputs", outputsRouter);

// Serve local source assets for Remotion preview
app.use("/assets", express.static(path.resolve("assets")));

// Serve built dashboard in production
app.use(express.static(path.resolve("dist/web")));

app.listen(port, () => {
  console.log(`Content engine server running on http://localhost:${port}`);
});
```

- [ ] **Step 5: Test server starts**

Run: `npx tsx src/server/index.ts`
Expected: `Content engine server running on http://localhost:4000`
(Ctrl+C to stop)

- [ ] **Step 6: Test API endpoints** (requires valid Supabase creds in .env)

Run:
```bash
curl http://localhost:4000/api/assets/conferences | head -c 200
```
Expected: JSON array of conferences (or auth error if .env not configured — that's fine)

- [ ] **Step 7: Commit**

```bash
git add src/server/
git commit -m "feat: add Express API server with asset, job, and output routes"
```

---

## Task 8: React Dashboard — App Shell

**Files:**
- Create: `src/web/index.html`
- Create: `src/web/main.tsx`
- Create: `src/web/App.tsx`

- [ ] **Step 1: Create HTML entry**

File: `src/web/index.html`

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>DTW Content Engine</title>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body {
        font-family: Inter, system-ui, -apple-system, sans-serif;
        background: #0a0a1a;
        color: #e0e0e0;
      }
      a { color: #4cc9f0; text-decoration: none; }
      a:hover { text-decoration: underline; }
    </style>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="./main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 2: Create React mount**

File: `src/web/main.tsx`

```tsx
import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.js";

const root = createRoot(document.getElementById("root")!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
```

- [ ] **Step 3: Create App with router**

File: `src/web/App.tsx`

```tsx
import React from "react";
import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import { AssetBrowser } from "./pages/AssetBrowser.js";
import { RenderPreview } from "./pages/RenderPreview.js";
import { OutputLibrary } from "./pages/OutputLibrary.js";

const navItems = [
  { path: "/", label: "Assets" },
  { path: "/preview", label: "Preview" },
  { path: "/outputs", label: "Outputs" },
];

const Nav: React.FC = () => {
  const location = useLocation();
  return (
    <nav
      style={{
        display: "flex",
        gap: 24,
        padding: "16px 24px",
        borderBottom: "1px solid #1a1a3e",
        alignItems: "center",
      }}
    >
      <span style={{ fontWeight: 700, fontSize: 18, color: "#FFDC47" }}>
        DTW Content Engine
      </span>
      <div style={{ display: "flex", gap: 16, marginLeft: 32 }}>
        {navItems.map((item) => (
          <Link
            key={item.path}
            to={item.path}
            style={{
              color: location.pathname === item.path ? "#FFDC47" : "#888",
              fontWeight: location.pathname === item.path ? 600 : 400,
              fontSize: 14,
            }}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <Nav />
      <main style={{ padding: 24 }}>
        <Routes>
          <Route path="/" element={<AssetBrowser />} />
          <Route path="/preview" element={<RenderPreview />} />
          <Route path="/outputs" element={<OutputLibrary />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
};
```

- [ ] **Step 4: Verify Vite dev server starts**

Run: `npx vite src/web`
Expected: Dev server starts (will show errors for missing page components — that's expected, fixed in next task)

- [ ] **Step 5: Commit**

```bash
git add src/web/index.html src/web/main.tsx src/web/App.tsx
git commit -m "feat: add React dashboard app shell with routing"
```

---

## Task 9: Dashboard Pages — Asset Browser

**Files:**
- Create: `src/web/pages/AssetBrowser.tsx`

- [ ] **Step 1: Create AssetBrowser page**

File: `src/web/pages/AssetBrowser.tsx`

```tsx
import React, { useEffect, useState } from "react";
import type {
  ConferenceSummary,
  EventSummary,
  SpeakerSummary,
  PosterSummary,
  PosterStyleSummary,
  ArtworkSummary,
} from "../../shared/api-types.js";

export const AssetBrowser: React.FC = () => {
  const [conferences, setConferences] = useState<ConferenceSummary[]>([]);
  const [selectedConference, setSelectedConference] = useState<string | null>(null);
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [speakers, setSpeakers] = useState<SpeakerSummary[]>([]);
  const [posters, setPosters] = useState<PosterSummary[]>([]);
  const [artwork, setArtwork] = useState<ArtworkSummary[]>([]);
  const [posterStyles, setPosterStyles] = useState<PosterStyleSummary[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [tab, setTab] = useState<"events" | "speakers" | "posters" | "artwork" | "styles">("events");

  useEffect(() => {
    fetch("/api/assets/conferences")
      .then((r) => r.json())
      .then(setConferences)
      .catch(console.error);
    fetch("/api/assets/poster-styles")
      .then((r) => r.json())
      .then(setPosterStyles)
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!selectedConference) return;
    Promise.all([
      fetch(`/api/assets/conferences/${selectedConference}/events`).then((r) => r.json()),
      fetch(`/api/assets/conferences/${selectedConference}/speakers`).then((r) => r.json()),
      fetch(`/api/assets/conferences/${selectedConference}/posters`).then((r) => r.json()),
      fetch(`/api/assets/conferences/${selectedConference}/artwork`).then((r) => r.json()),
    ]).then(([ev, sp, po, ar]) => {
      setEvents(ev);
      setSpeakers(sp);
      setPosters(po);
      setArtwork(ar);
    });
  }, [selectedConference]);

  const handleSync = async () => {
    if (!selectedConference) return;
    setSyncing(true);
    try {
      const result = await fetch(`/api/assets/conferences/${selectedConference}/sync`, {
        method: "POST",
      }).then((r) => r.json());
      alert(`Synced: ${result.downloaded} downloaded, ${result.cached} cached`);
    } catch (err) {
      alert(`Sync failed: ${err}`);
    } finally {
      setSyncing(false);
    }
  };

  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: "8px 16px",
    cursor: "pointer",
    borderBottom: active ? "2px solid #FFDC47" : "2px solid transparent",
    color: active ? "#FFDC47" : "#888",
    fontWeight: active ? 600 : 400,
    fontSize: 14,
    background: "none",
    border: "none",
    borderBottomWidth: 2,
    borderBottomStyle: "solid",
    borderBottomColor: active ? "#FFDC47" : "transparent",
  });

  const gridStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))",
    gap: 16,
    marginTop: 16,
  };

  const cardStyle: React.CSSProperties = {
    background: "#16213e",
    borderRadius: 8,
    overflow: "hidden",
    border: "1px solid #1a1a3e",
  };

  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>Asset Browser</h2>

      {/* Conference selector */}
      <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 24 }}>
        <select
          value={selectedConference ?? ""}
          onChange={(e) => setSelectedConference(e.target.value || null)}
          style={{
            background: "#16213e",
            color: "#e0e0e0",
            border: "1px solid #1a1a3e",
            borderRadius: 6,
            padding: "8px 12px",
            fontSize: 14,
          }}
        >
          <option value="">Select conference...</option>
          {conferences.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.city} {c.year})
            </option>
          ))}
        </select>
        {selectedConference && (
          <button
            onClick={handleSync}
            disabled={syncing}
            style={{
              background: "#FFDC47",
              color: "#0a0a1a",
              border: "none",
              borderRadius: 6,
              padding: "8px 16px",
              fontWeight: 600,
              cursor: syncing ? "not-allowed" : "pointer",
              opacity: syncing ? 0.6 : 1,
            }}
          >
            {syncing ? "Syncing..." : "Sync Assets"}
          </button>
        )}
      </div>

      {!selectedConference && (
        <p style={{ color: "#666" }}>Select a conference to browse assets.</p>
      )}

      {selectedConference && (
        <>
          {/* Tabs */}
          <div style={{ display: "flex", gap: 0, borderBottom: "1px solid #1a1a3e", marginBottom: 16 }}>
            <button style={tabStyle(tab === "events")} onClick={() => setTab("events")}>Events ({events.length})</button>
            <button style={tabStyle(tab === "speakers")} onClick={() => setTab("speakers")}>Speakers ({speakers.length})</button>
            <button style={tabStyle(tab === "posters")} onClick={() => setTab("posters")}>Posters ({posters.length})</button>
            <button style={tabStyle(tab === "artwork")} onClick={() => setTab("artwork")}>Artwork ({artwork.length})</button>
            <button style={tabStyle(tab === "styles")} onClick={() => setTab("styles")}>Styles ({posterStyles.length})</button>
          </div>

          {/* Events grid */}
          {tab === "events" && (
            <div style={gridStyle}>
              {events.map((e) => (
                <div key={e.id} style={cardStyle}>
                  {e.tileImageUrl && (
                    <img src={e.tileImageUrl} style={{ width: "100%", height: 160, objectFit: "cover" }} />
                  )}
                  <div style={{ padding: 12 }}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>{e.name}</div>
                    {e.venue && <div style={{ fontSize: 12, color: "#888" }}>{e.venue}</div>}
                    {e.startTime && (
                      <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>
                        {new Date(e.startTime).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Speakers grid */}
          {tab === "speakers" && (
            <div style={gridStyle}>
              {speakers.map((s) => (
                <div key={s.id} style={{ ...cardStyle, display: "flex", alignItems: "center", gap: 12, padding: 12 }}>
                  {s.imageUrl ? (
                    <img src={s.imageUrl} style={{ width: 56, height: 56, borderRadius: "50%", objectFit: "cover" }} />
                  ) : (
                    <div style={{ width: 56, height: 56, borderRadius: "50%", background: "#0f3460", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                      {s.name[0]}
                    </div>
                  )}
                  <div>
                    <div style={{ fontWeight: 600 }}>{s.name}</div>
                    {s.company && <div style={{ fontSize: 12, color: "#888" }}>{s.company}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Posters grid */}
          {tab === "posters" && (
            <div style={gridStyle}>
              {posters.map((p) => (
                <div key={p.id} style={cardStyle}>
                  {p.artUrl && (
                    <img src={p.artUrl} style={{ width: "100%", height: 200, objectFit: "cover" }} />
                  )}
                  <div style={{ padding: 12 }}>
                    <div style={{ fontWeight: 600 }}>{p.title}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Artwork grid */}
          {tab === "artwork" && (
            <div style={gridStyle}>
              {artwork.map((a) => (
                <div key={a.id} style={cardStyle}>
                  {a.resultUrl && (
                    <img src={a.resultUrl} style={{ width: "100%", height: 200, objectFit: "cover" }} />
                  )}
                  <div style={{ padding: 12 }}>
                    <div style={{ fontSize: 12, color: "#FFDC47", marginBottom: 4 }}>{a.style}</div>
                    {a.prompt && <div style={{ fontSize: 12, color: "#888" }}>{a.prompt.slice(0, 80)}...</div>}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Poster styles grid */}
          {tab === "styles" && (
            <div style={gridStyle}>
              {posterStyles.map((s) => (
                <div key={s.id} style={cardStyle}>
                  <img src={s.thumbUrl} style={{ width: "100%", height: 200, objectFit: "cover" }} />
                  <div style={{ padding: 12 }}>
                    <div style={{ fontWeight: 600, marginBottom: 4 }}>{s.label}</div>
                    {s.artStyle && <div style={{ fontSize: 12, color: "#4cc9f0" }}>{s.artStyle}</div>}
                    {s.mood && <div style={{ fontSize: 12, color: "#888", marginTop: 4 }}>Mood: {s.mood}</div>}
                    {s.colorPalette.length > 0 && (
                      <div style={{ display: "flex", gap: 4, marginTop: 8 }}>
                        {s.colorPalette.slice(0, 6).map((c, i) => (
                          <div
                            key={i}
                            style={{ width: 20, height: 20, borderRadius: 4, background: c, border: "1px solid #333" }}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
};
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 3: Commit**

```bash
git add src/web/pages/AssetBrowser.tsx
git commit -m "feat: add AssetBrowser dashboard page"
```

---

## Task 10: Dashboard Pages — Render Preview & Output Library

**Files:**
- Create: `src/web/pages/RenderPreview.tsx`
- Create: `src/web/pages/OutputLibrary.tsx`

- [ ] **Step 1: Create RenderPreview page**

File: `src/web/pages/RenderPreview.tsx`

```tsx
import React, { useState, useEffect } from "react";
import { Player } from "@remotion/player";
import { EventIntro } from "../../remotion/compositions/EventIntro.js";
import {
  FORMAT_DIMENSIONS,
  DEFAULT_FPS,
  INTRO_DURATION_SECONDS,
} from "../../remotion/lib/types.js";
import type {
  EventIntroProps,
  OutputFormat,
  ThemeConfig,
} from "../../remotion/lib/types.js";
import type { ConferenceSummary, EventSummary } from "../../shared/api-types.js";

const defaultTheme: ThemeConfig = {
  conferenceId: "preview",
  name: "Deep Tech Week",
  colors: {
    primary: "#FFDC47",
    secondary: "#1a1a2e",
    accent: "#FFDC47",
    background: "#0a0a1a",
    text: "#ffffff",
  },
  typography: {
    headingFont: "Inter, sans-serif",
    bodyFont: "Inter, sans-serif",
  },
  motionStyle: "cinematic",
  posterStyle: { name: "Futurist", referenceArtists: [], mood: "visionary" },
};

export const RenderPreview: React.FC = () => {
  const [conferences, setConferences] = useState<ConferenceSummary[]>([]);
  const [selectedConference, setSelectedConference] = useState<string | null>(null);
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<EventSummary | null>(null);
  const [format, setFormat] = useState<OutputFormat>("landscape");
  const [rendering, setRendering] = useState(false);
  const [renderStatus, setRenderStatus] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/assets/conferences")
      .then((r) => r.json())
      .then(setConferences);
  }, []);

  useEffect(() => {
    if (!selectedConference) return;
    fetch(`/api/assets/conferences/${selectedConference}/events`)
      .then((r) => r.json())
      .then(setEvents);
  }, [selectedConference]);

  const conference = conferences.find((c) => c.id === selectedConference);

  const theme: ThemeConfig = conference
    ? {
        ...defaultTheme,
        conferenceId: conference.id,
        name: conference.name,
        colors: {
          ...defaultTheme.colors,
          primary: conference.primaryColor ?? defaultTheme.colors.primary,
          accent: conference.accentHex ?? defaultTheme.colors.accent,
        },
      }
    : defaultTheme;

  const introProps: EventIntroProps = {
    eventName: selectedEvent?.name ?? "Select an event",
    eventTagline: selectedEvent?.tagline ?? undefined,
    eventDate: selectedEvent?.startTime
      ? new Date(selectedEvent.startTime).toLocaleDateString("en-US", {
          weekday: "long",
          month: "long",
          day: "numeric",
          year: "numeric",
        })
      : "",
    eventVenue: selectedEvent?.venue ?? undefined,
    speakers: [],
    artworkPath:
      selectedEvent?.tileImageUrl ??
      selectedEvent?.posterImageUrl ??
      "https://placehold.co/1920x1080/1a1a2e/FFDC47?text=Select+Event",
    theme,
    durationInFrames: INTRO_DURATION_SECONDS * DEFAULT_FPS,
    fps: DEFAULT_FPS,
  };

  const dims = FORMAT_DIMENSIONS[format];
  const playerScale = Math.min(800 / dims.width, 500 / dims.height);

  const handleRender = async () => {
    if (!selectedEvent) return;
    setRendering(true);
    setRenderStatus("Submitting render job...");
    try {
      const compositionId = `event-intro-${format}`;
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ compositionId, props: introProps, format }),
      });
      const job = await res.json();
      setRenderStatus(`Job ${job.id} queued. Check Outputs page for results.`);
    } catch (err) {
      setRenderStatus(`Render failed: ${err}`);
    } finally {
      setRendering(false);
    }
  };

  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>Render Preview</h2>

      {/* Controls */}
      <div style={{ display: "flex", gap: 12, marginBottom: 24, flexWrap: "wrap" }}>
        <select
          value={selectedConference ?? ""}
          onChange={(e) => {
            setSelectedConference(e.target.value || null);
            setSelectedEvent(null);
          }}
          style={{ background: "#16213e", color: "#e0e0e0", border: "1px solid #1a1a3e", borderRadius: 6, padding: "8px 12px" }}
        >
          <option value="">Conference...</option>
          {conferences.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        <select
          value={selectedEvent?.id ?? ""}
          onChange={(e) => setSelectedEvent(events.find((ev) => ev.id === e.target.value) ?? null)}
          style={{ background: "#16213e", color: "#e0e0e0", border: "1px solid #1a1a3e", borderRadius: 6, padding: "8px 12px" }}
        >
          <option value="">Event...</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>{e.name}</option>
          ))}
        </select>

        <select
          value={format}
          onChange={(e) => setFormat(e.target.value as OutputFormat)}
          style={{ background: "#16213e", color: "#e0e0e0", border: "1px solid #1a1a3e", borderRadius: 6, padding: "8px 12px" }}
        >
          <option value="landscape">Landscape (1920x1080)</option>
          <option value="portrait">Portrait (1080x1920)</option>
          <option value="square">Square (1080x1080)</option>
        </select>

        <button
          onClick={handleRender}
          disabled={rendering || !selectedEvent}
          style={{
            background: "#FFDC47",
            color: "#0a0a1a",
            border: "none",
            borderRadius: 6,
            padding: "8px 16px",
            fontWeight: 600,
            cursor: rendering || !selectedEvent ? "not-allowed" : "pointer",
            opacity: rendering || !selectedEvent ? 0.6 : 1,
          }}
        >
          {rendering ? "Rendering..." : "Render Video"}
        </button>
      </div>

      {renderStatus && (
        <div style={{ marginBottom: 16, padding: 12, background: "#16213e", borderRadius: 6, fontSize: 14 }}>
          {renderStatus}
        </div>
      )}

      {/* Player */}
      <div
        style={{
          background: "#000",
          borderRadius: 8,
          padding: 16,
          display: "inline-block",
        }}
      >
        <Player
          component={EventIntro}
          inputProps={introProps}
          durationInFrames={INTRO_DURATION_SECONDS * DEFAULT_FPS}
          fps={DEFAULT_FPS}
          compositionWidth={dims.width}
          compositionHeight={dims.height}
          style={{
            width: dims.width * playerScale,
            height: dims.height * playerScale,
          }}
          controls
          autoPlay
          loop
        />
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Create OutputLibrary page**

File: `src/web/pages/OutputLibrary.tsx`

```tsx
import React, { useEffect, useState } from "react";
import type { RenderJob } from "../../shared/api-types.js";

interface OutputFile {
  path: string;
  filename: string;
  url: string;
}

export const OutputLibrary: React.FC = () => {
  const [jobs, setJobs] = useState<RenderJob[]>([]);
  const [outputs, setOutputs] = useState<OutputFile[]>([]);

  const refresh = () => {
    fetch("/api/jobs")
      .then((r) => r.json())
      .then(setJobs)
      .catch(console.error);
    fetch("/api/outputs")
      .then((r) => r.json())
      .then(setOutputs)
      .catch(console.error);
  };

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 3000);
    return () => clearInterval(interval);
  }, []);

  const activeJobs = jobs.filter((j) => j.status === "queued" || j.status === "rendering");
  const completedJobs = jobs.filter((j) => j.status === "complete");
  const failedJobs = jobs.filter((j) => j.status === "failed");

  const statusColor = (status: string) => {
    switch (status) {
      case "queued": return "#888";
      case "rendering": return "#4cc9f0";
      case "complete": return "#4ade80";
      case "failed": return "#f87171";
      default: return "#888";
    }
  };

  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>Output Library</h2>

      {/* Active jobs */}
      {activeJobs.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 16, marginBottom: 8 }}>Active Renders</h3>
          {activeJobs.map((job) => (
            <div
              key={job.id}
              style={{
                background: "#16213e",
                borderRadius: 8,
                padding: 16,
                marginBottom: 8,
                border: "1px solid #1a1a3e",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <span style={{ fontWeight: 600 }}>{job.compositionId}</span>
                  <span style={{ color: "#888", marginLeft: 8, fontSize: 12 }}>{job.format}</span>
                </div>
                <span style={{ color: statusColor(job.status), fontWeight: 600, fontSize: 14 }}>
                  {job.status === "rendering" ? `${job.progress}%` : job.status}
                </span>
              </div>
              {job.status === "rendering" && (
                <div style={{ marginTop: 8, height: 4, background: "#0a0a1a", borderRadius: 2, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${job.progress}%`, background: "#4cc9f0", transition: "width 0.3s" }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Rendered outputs */}
      <h3 style={{ fontSize: 16, marginBottom: 8 }}>Rendered Videos</h3>
      {outputs.length === 0 && completedJobs.length === 0 ? (
        <p style={{ color: "#666" }}>No rendered videos yet. Use the Preview page to trigger a render.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(350px, 1fr))", gap: 16 }}>
          {outputs.map((output) => (
            <div
              key={output.path}
              style={{ background: "#16213e", borderRadius: 8, overflow: "hidden", border: "1px solid #1a1a3e" }}
            >
              <video
                src={output.url}
                controls
                style={{ width: "100%", maxHeight: 250, objectFit: "contain", background: "#000" }}
              />
              <div style={{ padding: 12 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{output.filename}</div>
                <a
                  href={output.url}
                  download
                  style={{ fontSize: 12, color: "#4cc9f0", marginTop: 4, display: "inline-block" }}
                >
                  Download
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Failed jobs */}
      {failedJobs.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <h3 style={{ fontSize: 16, marginBottom: 8, color: "#f87171" }}>Failed Renders</h3>
          {failedJobs.map((job) => (
            <div
              key={job.id}
              style={{ background: "#1a0a0a", borderRadius: 8, padding: 12, marginBottom: 8, border: "1px solid #3a1a1a" }}
            >
              <div style={{ fontWeight: 600 }}>{job.compositionId} ({job.format})</div>
              <div style={{ fontSize: 12, color: "#f87171", marginTop: 4 }}>{job.error}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
```

- [ ] **Step 3: Verify full project compiles**

Run: `npx tsc --noEmit`
Expected: PASS

- [ ] **Step 4: Commit**

```bash
git add src/web/pages/
git commit -m "feat: add RenderPreview and OutputLibrary dashboard pages"
```

---

## Task 11: Integration Test — Full Workflow

**Files:** None (testing existing code)

- [ ] **Step 1: Set up .env with real credentials**

Copy the Supabase service role key from the conference platform's environment into `.env`:
```
SUPABASE_URL=https://opthpnxhzznsfjqovbes.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<actual key>
PORT=4000
```

- [ ] **Step 2: Start the Express server**

Run: `npx tsx src/server/index.ts`
Expected: `Content engine server running on http://localhost:4000`

- [ ] **Step 3: Test conference listing**

In another terminal:
```bash
curl -s http://localhost:4000/api/assets/conferences | python3 -m json.tool | head -30
```
Expected: JSON array with conference objects (sf-2024, nyc-2025, sf-2025)

- [ ] **Step 4: Test event listing for a conference**

```bash
# Use the ID of the first conference from step 3
curl -s "http://localhost:4000/api/assets/conferences/<conference-id>/events" | python3 -m json.tool | head -30
```
Expected: JSON array of events

- [ ] **Step 5: Test poster styles**

```bash
curl -s http://localhost:4000/api/assets/poster-styles | python3 -m json.tool | head -30
```
Expected: JSON array with poster style objects including labels, color palettes, moods

- [ ] **Step 6: Start Vite dev server in another terminal**

Run: `npx vite src/web`
Expected: Dev server at http://localhost:3001 — navigate to it in browser

- [ ] **Step 7: Verify Asset Browser page**

Open http://localhost:3001 in browser:
- Conference dropdown should populate
- Selecting a conference should show events, speakers, posters, artwork, styles tabs
- Images should load from Supabase storage URLs

- [ ] **Step 8: Test Remotion Studio**

Run: `npx remotion studio src/remotion/index.ts`
Expected: Studio opens with event-intro compositions, preview plays

- [ ] **Step 9: Verify Preview page**

Open http://localhost:3001/preview:
- Select a conference and event
- Remotion Player should show the composition with real event data
- Play/scrub controls should work

- [ ] **Step 10: Commit CLAUDE.md for the new project**

Create `CLAUDE.md` at the project root with essential dev instructions:

```markdown
# Deep Tech Week Content Engine

## Overview
Media content engine for Deep Tech Week conferences. Reads from the shared Supabase DB, composes video with Remotion, serves a React dashboard.

## Commands
```bash
npm run dev          # Start Express API server (port 4000)
npm run dev:studio   # Start Remotion Studio
npm run dev:web      # Start Vite dashboard dev server (port 3001)
npm run start        # Production server
npm run typecheck    # Type check
```

## Architecture
- `src/server/` — Express API (assets, jobs, outputs)
- `src/remotion/` — Remotion compositions and components
- `src/web/` — React dashboard (Vite)
- `src/shared/` — Types shared between server and web
- `assets/` — Local file storage (git-ignored)

## Sibling Project
Conference platform at `../deep-tech-week/`. Supabase credentials in `.env`.
```

```bash
git add CLAUDE.md
git commit -m "feat: add CLAUDE.md with project dev instructions"
```

---

## Task Summary

| Task | Description | Depends On |
|------|-------------|------------|
| 1 | Project scaffolding (package.json, configs, deps) | — |
| 2 | Supabase client, storage provider, asset pipeline | 1 |
| 3 | Remotion types (ThemeConfig, props) and motion presets | 1 |
| 4 | Remotion components (KenBurns, TextReveal, Branded) | 3 |
| 5 | EventIntro composition + Root + Remotion entry | 4 |
| 6 | Render queue service | 3, 5 |
| 7 | Express API server with routes | 2, 6 |
| 8 | React dashboard app shell | 1 |
| 9 | Asset Browser page | 8 |
| 10 | Render Preview + Output Library pages | 5, 8 |
| 11 | Integration test — full workflow | All |
