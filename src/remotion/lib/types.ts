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

export interface SponsorInfo {
  name: string;
  logoUrl: string;
  tier: string;
}

export interface EventIntroProps {
  eventName: string;
  eventTagline?: string;
  eventDate: string;
  eventVenue?: string;
  conferenceName: string;
  conferenceLogoUrl?: string;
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
  posterUrls: string[];        // Published event poster images
  holdingSlideUrls: string[];  // Per-segment holding slides
  sponsors: SponsorInfo[];     // Conference sponsors for closing card
  theme: ThemeConfig;
  durationInFrames: number;
  fps: number;
}

/** Compute dynamic duration: ~10s base + 2s per speaker + 3s for sponsors if present */
export function computeIntroDuration(speakerCount: number, hasSponsors: boolean): number {
  return 10 + (speakerCount * 2) + (hasSponsors ? 3 : 0);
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
