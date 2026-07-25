# Storyboard-to-Video Pipeline (v2) — Design Spec

Implements Feature 2 of the original design spec (`2026-04-15-content-engine-design.md`): longer-form video composed from AI-generated scene imagery, cut to a user-provided soundtrack.

## Decisions Made

- **Generation provider:** fal.ai, one `FAL_KEY` (already in `.env`). Default models: ByteDance **Seedream** for scene stills, ByteDance **Seedance 2.0 image-to-video** for scene clips. Model IDs are config strings, not code, so Kling/Veo/etc. are swappable per scene or globally.
- **Songs:** user-provided files dropped into `audio/` (e.g. Suno exports). No music-gen API. Cue markers are manual timestamps.
- **Video is opt-in per scene.** Default scene treatment is an animated still (Ken Burns / parallax on the generated image). AI video (~$0.50–1 per scene) is enabled by a per-scene flag.
- Seedance's native audio is discarded — the soundtrack is the only audio track.

## Data Model

As specced in the original doc, stored as JSON files in `storyboards/`:

```typescript
interface Storyboard {
  id: string;
  name: string;
  conferenceId: string;
  eventId?: string;
  scenes: Scene[];
  audioTrackPath: string;      // relative to audio/
  audioCues: AudioCue[];       // manual beat/section markers
  themeConfig: ThemeConfig;    // reused from v1
}

interface Scene {
  id: string;
  order: number;
  description: string;         // prompt seed for generation
  durationMs: number;          // hint; audio cues win when present
  style: string;               // mood/direction folded into the prompt
  referenceImagePaths: string[];
  useVideo: boolean;           // opt-in AI video for this scene
  generatedImagePath?: string;
  generatedVideoPath?: string;
  transition: 'cut' | 'crossfade' | 'wipe' | 'zoom';
}

interface AudioCue {
  timestampMs: number;
  label: string;               // "beat", "drop", "section-change"
}
```

## Components

### Generation layer — `src/pipeline/generators/`

- `types.ts` — `ImageGenerator` / `VideoGenerator` interfaces from the original spec, plus `GenerationConfig` (model IDs, defaults).
- `fal.ts` — `FalGenerator` implementing both interfaces via `@fal-ai/client`. Image: text-to-image with the scene description + style + theme palette folded into the prompt. Video: image-to-video with the scene still as reference frame, 3–5s, audio stripped.
- Outputs land in `assets/generated/images/` and `assets/generated/video/` (gitignored), named `{storyboardId}-{sceneId}-{timestamp}`.

### Server

- `src/server/routes/storyboards.ts` — CRUD over the JSON files in `storyboards/`; list audio files in `audio/`.
- `src/server/services/storyboard-store.ts` — read/write/validate storyboard JSON.
- Generation endpoints: `POST /api/storyboards/:id/scenes/:sceneId/generate-image`, `.../generate-video`, and `POST /api/storyboards/:id/generate-all`. Generation runs as jobs through the existing render-queue pattern so the dashboard sees progress; results write the generated paths back into the storyboard JSON.
- Static serving for `audio/` and `assets/generated/`.

### Remotion — `src/remotion/compositions/StoryboardVideo.tsx`

- Props: a full `Storyboard`.
- Sequences scenes in order. Scene timing: boundaries snap to the nearest `audioCue` timestamp when cues exist; otherwise `durationMs` hints are used.
- Per scene: renders `generatedVideoPath` via `<OffthreadVideo muted>` if present, else the generated still with the existing `KenBurns` component.
- Transitions between scenes per the scene's `transition` field (cut, crossfade, wipe, zoom).
- `<Audio>` with the soundtrack file; total duration = min(soundtrack length, sum of scenes).
- Registered in `Root.tsx` with a `calculateMetadata` that derives duration/fps from the storyboard.

### Dashboard — `src/web/pages/Storyboards.tsx`

- List storyboards; create/rename/delete.
- Scene strip: thumbnails, description/style editing, reorder, per-scene generate-image / generate-video buttons with job status, `useVideo` toggle, transition picker.
- Audio panel: pick a file from `audio/`, native `<audio>` scrubber, add/remove cue markers at the current playhead.
- Remotion Player preview of `StoryboardVideo` with the current storyboard.
- Render button → existing job queue → Output Library.

## Housekeeping folded in

- CLAUDE.md port correction: API server runs on **4001**, not 4000.
- Create `assets/generated/`, `audio/`, `storyboards/` with `.gitkeep`; add `assets/generated/` to `.gitignore`.

## Out of Scope

Beat detection, music generation APIs, Supabase writes, cloud rendering, auth (unchanged from the original spec).
