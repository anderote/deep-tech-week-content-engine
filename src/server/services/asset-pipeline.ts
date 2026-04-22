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
      "id, name, conference_id, description, tagline, start_time, end_time, venue, tile_image_url, banner_image, poster_image_url, image_square_url, image_tall_url, image_wide_url, tier, industry_tags, stage_focus"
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
    tier: e.tier ?? "community",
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

export async function fetchEventSpeakers(
  eventId: string
): Promise<SpeakerSummary[]> {
  // Get speakers
  const { data, error } = await supabase
    .from("event_speakers")
    .select(
      "speaker_id, role, talk_title, display_order, speakers(id, name, title, company, image_url, tags)"
    )
    .eq("event_id", eventId)
    .order("display_order", { ascending: true });

  if (error) throw error;

  // Get presentation segments with holding slides (ordered by display_order)
  const { data: segments } = await supabase
    .from("event_segments")
    .select("display_order, holding_slide_url, title, segment_type, speaker_ids")
    .eq("event_id", eventId)
    .in("segment_type", ["presentation", "panel"])
    .not("holding_slide_url", "is", null)
    .order("display_order", { ascending: true });

  const slidesInOrder = (segments ?? []).map((s) => ({
    slideUrl: s.holding_slide_url as string,
    title: s.title as string,
    speakerIds: (s.speaker_ids as string[]) ?? [],
  }));

  // Match speakers to holding slides:
  // 1. Try matching via speaker_ids in segments
  // 2. Fall back to positional matching (speaker order ≈ segment order)
  const speakerRows = (data ?? []).filter((row) => row.speakers);
  const usedSlideIndices = new Set<number>();

  return speakerRows.map((row, speakerIdx) => {
      const s = row.speakers as any;

      // Try to find a segment that references this speaker
      let holdingSlideUrl: string | undefined;
      let talkTitle: string | undefined;

      for (let si = 0; si < slidesInOrder.length; si++) {
        if (usedSlideIndices.has(si)) continue;
        const seg = slidesInOrder[si];
        if (seg.speakerIds.includes(row.speaker_id)) {
          holdingSlideUrl = seg.slideUrl;
          talkTitle = seg.title;
          usedSlideIndices.add(si);
          break;
        }
      }

      // Positional fallback: match speaker N to unclaimed segment N
      if (!holdingSlideUrl) {
        for (let si = 0; si < slidesInOrder.length; si++) {
          if (!usedSlideIndices.has(si)) {
            holdingSlideUrl = slidesInOrder[si].slideUrl;
            talkTitle = slidesInOrder[si].title;
            usedSlideIndices.add(si);
            break;
          }
        }
      }

      return {
        id: s.id,
        name: s.name,
        title: s.title,
        company: s.company,
        imageUrl: s.image_url,
        tags: s.tags ?? [],
        holdingSlideUrl,
        talkTitle: row.talk_title || talkTitle,
      };
    });
}

export async function fetchEventPosters(
  eventId: string
): Promise<string[]> {
  const { data, error } = await supabase
    .from("event_posters")
    .select("image_url")
    .eq("event_id", eventId)
    .eq("published", true)
    .order("sort_order", { ascending: true });

  if (error) throw error;

  return (data ?? [])
    .map((row) => row.image_url as string)
    .filter(Boolean);
}

export interface SponsorResult {
  name: string;
  logoUrl: string;
  tier: string;
}

export async function fetchConferenceSponsors(
  conferenceId: string
): Promise<SponsorResult[]> {
  const { data, error } = await supabase
    .from("conference_sponsors")
    .select("tier_type, display_order, organization:organization_id(name, logo_url, logo_light_url, preferred_display_logo_url)")
    .eq("conference_id", conferenceId)
    .order("display_order", { ascending: true });

  if (error) throw error;

  return (data ?? [])
    .filter((row) => row.organization)
    .map((row) => {
      const org = row.organization as any;
      const logoUrl = org.preferred_display_logo_url || org.logo_light_url || org.logo_url;
      return {
        name: org.name ?? "",
        logoUrl: logoUrl ?? "",
        tier: row.tier_type ?? "",
      };
    })
    .filter((s) => s.logoUrl);
}

export async function fetchEventHoldingSlides(
  eventId: string
): Promise<string[]> {
  const { data, error } = await supabase
    .from("event_segments")
    .select("holding_slide_url")
    .eq("event_id", eventId)
    .not("holding_slide_url", "is", null)
    .order("display_order", { ascending: true });

  if (error) throw error;

  return (data ?? [])
    .map((row) => row.holding_slide_url as string)
    .filter(Boolean);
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
