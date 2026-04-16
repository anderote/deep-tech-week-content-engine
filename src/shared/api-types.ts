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
  tier: string;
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
  holdingSlideUrl?: string;
  talkTitle?: string;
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
