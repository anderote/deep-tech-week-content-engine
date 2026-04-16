import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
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

  const artworkStart = 0;
  const textStart = Math.floor(fps * 2);
  const speakerStart = Math.floor(fps * 5);
  const fadeOutStart = durationInFrames - Math.floor(fps * 1.5);

  const globalFadeOut = fadeOut(frame, fadeOutStart, Math.floor(fps * 1.5));

  return (
    <AbsoluteFill style={{ backgroundColor: theme.colors.background }}>
      <div style={{ opacity: globalFadeOut, width: "100%", height: "100%" }}>
        <Branded theme={theme}>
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
