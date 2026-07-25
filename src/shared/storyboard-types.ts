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
