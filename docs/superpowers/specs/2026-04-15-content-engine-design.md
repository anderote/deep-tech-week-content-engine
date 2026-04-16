# Deep Tech Week Content Engine — Design Spec

## Overview

A TypeScript content generation pipeline and web dashboard for producing video and animated media content for Deep Tech Week conferences. Reads event, speaker, and artwork data from the shared Supabase database, uses Remotion for programmatic video composition, and outputs short social clips and animated graphics.

The system is built in two phases:
- **v1**: Event intro videos (10-15s) composed from existing conference assets
- **v2**: Storyboard-to-video pipeline with AI image/video generation, multi-clip composition synced to soundtracks

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                    Data Sources                      │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │
│  │  Supabase DB │  │ Media Server │  │ AI Video   │ │
│  │  (shared)    │  │ (future)     │  │ APIs       │ │
│  └──────┬───────┘  └──────┬───────┘  │ (future)   │ │
│         │                 │          └─────┬──────┘ │
└─────────┼─────────────────┼────────────────┼────────┘
          ▼                 ▼                ▼
┌─────────────────────────────────────────────────────┐
│              Content Engine Core (Node/TS)           │
│  ┌─────────────┐ ┌────────────┐ ┌────────────────┐  │
│  │   Asset     │ │  Template  │ │    Render      │  │
│  │  Pipeline   │ │   System   │ │    Engine      │  │
│  └─────────────┘ └────────────┘ └────────────────┘  │
│  ┌─────────────────────────────────────────────────┐ │
│  │  Generation Interface (pluggable, stubbed v1)   │ │
│  └─────────────────────────────────────────────────┘ │
└──────────────────────┬──────────────────────────────┘
                       ▼
┌─────────────────────────────────────────────────────┐
│                  Web Dashboard (React)               │
│  Asset Browser │ Render Preview │ Jobs │ Output Lib  │
└──────────────────────┬──────────────────────────────┘
                       ▼
┌─────────────────────────────────────────────────────┐
│                     Outputs                          │
│  Social Clips (10-15s) │ Animated Graphics (loops)  │
│              Local filesystem storage                │
└─────────────────────────────────────────────────────┘
```

## Tech Stack

| Component | Technology | Rationale |
|-----------|-----------|-----------|
| Language | TypeScript | Matches conference platform, Remotion requires it |
| Video composition | Remotion | Programmatic React-based video, Claude can write compositions |
| Frontend | React | Required by Remotion, shared component model for dashboard + compositions |
| Backend API | Express | Lightweight server for dashboard API and job management, widest ecosystem compatibility |
| Database | Supabase (shared) | Read from existing conference DB, no separate data store |
| Image processing | Sharp | Proven in conference platform, fast Node-native |
| Type sharing | @dtw/types | Reuse existing type definitions from conference monorepo |
| Storage | Local filesystem | v1 simplicity, abstracted for future media server |

**Why React instead of Svelte:** The conference platform uses SvelteKit, but Remotion is React-native. Using React for the dashboard means Remotion compositions and the preview player embed directly — no iframe boundary, shared component model, single build toolchain. The content engine is a separate product so framework divergence is acceptable.

## Project Structure

```
deep-tech-week-content-engine/
├── src/
│   ├── server/                # API server
│   │   ├── routes/            # REST endpoints (assets, jobs, renders)
│   │   └── services/          # Business logic
│   ├── pipeline/              # Content generation pipeline
│   │   ├── sources/           # Supabase data fetchers
│   │   ├── processors/        # Image processing (Sharp)
│   │   └── generators/        # AI generation adapters (stubbed v1)
│   ├── remotion/              # Remotion project
│   │   ├── compositions/      # Video/animation compositions
│   │   ├── templates/         # Reusable template components
│   │   └── lib/               # Shared motion presets, utilities
│   ├── web/                   # React dashboard
│   │   └── pages/             # Asset browser, preview, jobs, output library
│   └── storage/               # Storage abstraction layer
├── assets/                    # Local asset storage
│   ├── source/                # Downloaded source assets from Supabase
│   ├── generated/             # AI-generated images/video (v2)
│   └── output/                # Final rendered content
├── audio/                     # User-provided soundtrack files
├── package.json
└── tsconfig.json
```

## Feature 1: Event Intro Videos (v1)

### Purpose

Generate 10-15 second animated intro videos for conference events. Pull event artwork, poster styles, and metadata from Supabase, apply a conference-specific theme, compose in Remotion, render to video.

### Asset Pipeline

**What it fetches from Supabase:**

| Table | Data | Purpose |
|-------|------|---------|
| `conferences` | Name, dates, branding | Conference identity |
| `events` | Title, description, speakers, schedule | Event details for text overlays |
| `speakers` | Name, bio, company, photo URL | Speaker information |
| `artwork_generations` / `image_generations` | Generated artwork + metadata | Hero imagery for compositions |
| `posters` | Collectible event poster artwork | Visual identity per event |
| `photos` | Event photography | Background/supplementary imagery |

**Additionally fetched for style:**
- Poster style presets (art direction metadata: style name, reference artists, color palettes, mood descriptors) used to generate the posters — these form the **style palette** for each event/conference
- Reference poster artwork — the actual generated poster images

**Pipeline flow:**
1. Query Supabase for conference/event data
2. Download referenced images (artwork, posters, photos, speaker photos) to `assets/source/`
3. Generate a manifest mapping Supabase IDs → local file paths
4. Preprocess images with Sharp as needed (resize, format convert, thumbnails)
5. Assets are now available for Remotion compositions to reference by local path

**Design decisions:**
- Read-only consumer of Supabase — never writes back
- Local cache with manifest avoids re-downloading unchanged assets
- Storage interface abstracts filesystem access for future media server migration

### Template System

**ThemeConfig** — per-conference visual identity:
```typescript
interface ThemeConfig {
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
  motionStyle: 'smooth' | 'punchy' | 'cinematic' | 'minimal';
  posterStyle: {
    name: string;           // e.g., "Futurist", "Ethereal"
    referenceArtists: string[];
    mood: string;
  };
  logo?: string;            // path to conference logo
}
```

Theme configs are derived from the poster style references stored in Supabase. They can be manually overridden or extended.

**Event Intro Composition:**

A Remotion composition that takes:
- Event metadata (title, date, speakers, venue)
- Artwork/poster image paths
- ThemeConfig

And produces a 10-15s video with:
- Ken-burns / slow zoom on event artwork
- Text reveals (event name, date, key info)
- Speaker photo/name callouts if applicable
- Conference branding (logo, colors)
- Transitions between elements

**Motion presets** — reusable animation building blocks:
- `fadeIn` / `fadeOut` — opacity transitions
- `slideIn` — directional entrance
- `scaleReveal` — scale from 0 to 1
- `kenBurns` — slow pan/zoom on static images
- `parallax` — layered depth movement
- `textReveal` — character/word-by-word text animation

**Output format presets:**
- 1080x1080 (Instagram feed)
- 1080x1920 (Instagram/TikTok stories/reels)
- 1920x1080 (YouTube, Twitter, general landscape)

### Render Engine

- Uses Remotion's `renderMedia()` API for server-side rendering
- Job-based: render requests go into a queue, execute sequentially (single machine for v1)
- Each job tracks: status (queued, rendering, complete, failed), progress %, output path, render logs
- Output saved to `assets/output/{conferenceId}/{eventId}/{template}-{format}-{timestamp}.mp4`

## Feature 2: Storyboard-to-Video Pipeline (v2)

### Purpose

Create longer-form video content by storyboarding scenes, generating AI imagery per scene, optionally generating AI video clips, then composing everything in Remotion with cuts synced to a user-provided soundtrack.

### Workflow

1. **Storyboard** — Define a sequence of scenes collaboratively with Claude. Each scene has: description, mood/style direction, duration hint, transition to next scene.

2. **AI Image Generation** — Generate a still image for each scene using AI (service TBD). Images reference the event's style palette for visual coherence.

3. **AI Video Generation** (optional) — Send scene stills to a video generation API as reference frames. Get back short video clips (3-5s each). This step is optional — scenes can use animated stills (ken-burns, parallax) instead.

4. **Composition** — Claude writes a Remotion composition that:
   - Sequences the video clips / animated stills
   - Adds cuts and transitions between scenes
   - Overlays text, branding, titles as needed
   - Syncs cut points and transitions to beats/cues in the soundtrack

5. **Render** — Final render with audio track mixed in.

### Storyboard Data Model

```typescript
interface Storyboard {
  id: string;
  name: string;
  conferenceId: string;
  eventId?: string;
  scenes: Scene[];
  audioTrackPath: string;
  audioCues: AudioCue[];     // beat/timestamp markers for sync
  themeConfig: ThemeConfig;
}

interface Scene {
  id: string;
  order: number;
  description: string;
  durationMs: number;
  style: string;             // mood/direction for AI generation
  referenceImagePaths: string[];
  generatedImagePath?: string;
  generatedVideoPath?: string;
  transition: 'cut' | 'crossfade' | 'wipe' | 'zoom';
}

interface AudioCue {
  timestampMs: number;
  label: string;             // e.g., "beat", "drop", "section-change"
}
```

Storyboards are stored as JSON files locally. No database needed for v1 — Claude and the user iterate on them as files.

### AI Generation Interface

Pluggable adapter pattern — swap providers without changing pipeline code:

```typescript
interface ImageGenerator {
  generate(prompt: string, options: ImageGenOptions): Promise<GeneratedImage>;
}

interface VideoGenerator {
  generate(referenceImage: string, options: VideoGenOptions): Promise<GeneratedVideo>;
}
```

Concrete adapters implemented as needed (Grok, Runway, Kling, Fal, etc.). v1 ships with the interface only — no concrete adapter required since the image/video generation is exploratory.

### Audio Sync

- User provides audio tracks in `audio/` directory
- Audio cue markers can be defined manually or extracted (beat detection is out of scope for now — manual timestamps)
- Remotion compositions reference the audio file and use cue timestamps to time cuts and transitions
- Remotion has native `<Audio>` support for mixing audio into renders

## Web Dashboard

### Purpose

Browse assets, preview Remotion compositions, trigger and monitor render jobs, organize outputs. Not an editor — creative decisions happen in Claude conversations and Remotion code.

### Pages

**Asset Browser**
- Browse conferences → events → associated artwork, posters, photos, speakers
- Thumbnail grid with metadata
- Filter by conference, event, type
- View style palette per event (poster style, colors, references)

**Render Preview**
- Embed Remotion Player component for in-browser composition preview
- Select composition, provide props (event, theme, format)
- Play/scrub through before committing to a full render

**Job Runner**
- Trigger render jobs (select composition + props + output format)
- View queue of pending/active/completed jobs
- Progress indicator and render logs
- Re-render with different parameters

**Output Library**
- Browse rendered outputs organized by conference/event
- Video playback
- Metadata (template used, render settings, timestamp)
- Download/export

### Technical Approach

- React SPA served by the same Express server
- Remotion Player component for previews (client-side, no server render needed)
- REST API for asset queries, job management, file serving
- Simple — no auth needed for v1 (local tool), add auth when deployed

## Storage

### v1: Local Filesystem

```
assets/
├── source/                    # Downloaded from Supabase
│   ├── artwork/               # Event artwork and poster images
│   ├── photos/                # Event photos
│   ├── speakers/              # Speaker headshots
│   └── styles/                # Style reference metadata/images
├── generated/                 # AI-generated content (v2)
│   ├── images/                # Scene stills
│   └── video/                 # Scene video clips
└── output/                    # Final renders
    └── {conferenceId}/
        └── {eventId}/
            └── {template}-{format}-{timestamp}.mp4

audio/                         # User-provided soundtracks
storyboards/                   # Storyboard JSON files (v2)
```

### Future: Media Server

Storage access is behind an interface:

```typescript
interface StorageProvider {
  read(path: string): Promise<Buffer>;
  write(path: string, data: Buffer): Promise<string>;
  list(prefix: string): Promise<string[]>;
  getUrl(path: string): string;
}
```

v1 implements `LocalStorageProvider`. Future `MediaServerStorageProvider` swaps in without changing pipeline or dashboard code.

## What's Out of Scope

- Writing back to Supabase — this is a read-only consumer
- User authentication — local tool for v1
- Cloud rendering — local Remotion renders only
- Beat detection / automatic audio analysis — manual cue markers
- Specific AI generation provider integrations — interface only in v1
- Video from recorded talks — future capability once media server exists
- Deployment infrastructure — local dev only for v1
