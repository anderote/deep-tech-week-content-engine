import React, { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Player } from "@remotion/player";
import { EventIntro } from "../../remotion/compositions/EventIntro.js";
import {
  FORMAT_DIMENSIONS,
  DEFAULT_FPS,
  computeIntroDuration,
} from "../../remotion/lib/types.js";
import type {
  EventIntroProps,
  OutputFormat,
  ThemeConfig,
  SponsorInfo,
} from "../../remotion/lib/types.js";
import type { ConferenceSummary, EventSummary, SpeakerSummary } from "../../shared/api-types.js";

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
  const [searchParams, setSearchParams] = useSearchParams();
  const [conferences, setConferences] = useState<ConferenceSummary[]>([]);
  const [selectedConference, setSelectedConference] = useState<string | null>(
    searchParams.get("conference")
  );
  const [events, setEvents] = useState<EventSummary[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<EventSummary | null>(null);
  const [format, setFormat] = useState<OutputFormat>("landscape");
  const [speakers, setSpeakers] = useState<SpeakerSummary[]>([]);
  const [posterUrls, setPosterUrls] = useState<string[]>([]);
  const [holdingSlideUrls, setHoldingSlideUrls] = useState<string[]>([]);
  const [sponsors, setSponsors] = useState<SponsorInfo[]>([]);
  const [rendering, setRendering] = useState(false);
  const [renderStatus, setRenderStatus] = useState<string | null>(null);
  const pendingEventId = searchParams.get("event");

  // Sync selection state to URL
  useEffect(() => {
    const params: Record<string, string> = {};
    if (selectedConference) params.conference = selectedConference;
    if (selectedEvent) params.event = selectedEvent.id;
    setSearchParams(params, { replace: true });
  }, [selectedConference, selectedEvent]);

  useEffect(() => {
    fetch("/api/assets/conferences")
      .then((r) => r.json())
      .then(setConferences);
  }, []);

  // Fetch sponsors when conference changes
  useEffect(() => {
    if (!selectedConference) {
      setSponsors([]);
      return;
    }
    fetch(`/api/assets/conferences/${selectedConference}/sponsors`)
      .then((r) => r.json())
      .then(setSponsors)
      .catch(console.error);
  }, [selectedConference]);

  // Fetch event-specific speakers and posters when event changes
  useEffect(() => {
    if (!selectedEvent) {
      setSpeakers([]);
      setPosterUrls([]);
      setHoldingSlideUrls([]);
      return;
    }
    fetch(`/api/assets/events/${selectedEvent.id}/speakers`)
      .then((r) => r.json())
      .then(setSpeakers)
      .catch(console.error);
    fetch(`/api/assets/events/${selectedEvent.id}/posters`)
      .then((r) => r.json())
      .then(setPosterUrls)
      .catch(console.error);
    fetch(`/api/assets/events/${selectedEvent.id}/holding-slides`)
      .then((r) => r.json())
      .then(setHoldingSlideUrls)
      .catch(console.error);
  }, [selectedEvent]);

  useEffect(() => {
    if (!selectedConference) return;
    fetch(`/api/assets/conferences/${selectedConference}/events`)
      .then((r) => r.json())
      .then((data: EventSummary[]) => {
        setEvents(data);
        // Auto-select event from URL on first load
        if (pendingEventId && !selectedEvent) {
          const match = data.find((e) => e.id === pendingEventId);
          if (match) setSelectedEvent(match);
        }
      });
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

  const speakerProps = speakers.map((s) => ({
    name: s.name,
    title: s.title ?? undefined,
    company: s.company ?? undefined,
    imagePath: s.imageUrl ?? undefined,
    holdingSlideUrl: s.holdingSlideUrl,
    talkTitle: s.talkTitle,
  }));

  const durationSeconds = computeIntroDuration(speakerProps.length, sponsors.length > 0);
  const durationInFrames = durationSeconds * DEFAULT_FPS;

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
    conferenceName: conference?.name ?? "Deep Tech Week",
    posterUrls,
    holdingSlideUrls,
    speakers: speakerProps,
    sponsors,
    artwork: {
      wide: selectedEvent?.imagePaths?.wide,
      tall: selectedEvent?.imagePaths?.tall,
      square: selectedEvent?.imagePaths?.square,
      tile: selectedEvent?.tileImageUrl ?? undefined,
    },
    theme,
    durationInFrames,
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
          onChange={(ev) => {
            setSelectedConference(ev.target.value || null);
            setSelectedEvent(null);
            setEvents([]);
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

        <span style={{ alignSelf: "center", fontSize: 13, color: "#888" }}>
          {durationSeconds}s &bull; {speakers.length} speakers &bull; {sponsors.length} sponsors &bull; {posterUrls.length} posters
        </span>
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
          component={EventIntro as any}
          inputProps={introProps}
          durationInFrames={durationInFrames}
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
