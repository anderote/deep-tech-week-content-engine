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
  conferenceName: "Deep Tech Week NYC 2026",
  speakers: [
    { name: "Jane Chen", company: "Anthropic", title: "Research Lead" },
    { name: "Alex Rivera", company: "NVIDIA", title: "VP Engineering" },
  ],
  artwork: {
    wide: "https://placehold.co/1920x1080/1a1a2e/FFDC47?text=Wide+Artwork",
    square: "https://placehold.co/1080x1080/1a1a2e/FFDC47?text=Square+Artwork",
    tall: "https://placehold.co/1080x1920/1a1a2e/FFDC47?text=Tall+Artwork",
  },
  posterUrls: [],
  holdingSlideUrls: [],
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
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            component={EventIntro as any}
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
