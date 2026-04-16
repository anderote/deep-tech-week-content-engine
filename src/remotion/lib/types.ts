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
  conferenceName: string;
  speakers: Array<{
    name: string;
    title?: string;
    company?: string;
    imagePath?: string;
    holdingSlideUrl?: string;
    talkTitle?: string;
  }>;
  artwork: {
    wide?: string;
    tall?: string;
    square?: string;
    tile?: string;   // Luma cover image (fallback)
  };
  posterUrls: string[];        // Generated poster images for the event
  holdingSlideUrls: string[];  // Per-segment holding slides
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
