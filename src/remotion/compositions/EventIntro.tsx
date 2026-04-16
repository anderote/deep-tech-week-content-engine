import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  Img,
} from "remotion";
import { KenBurns } from "../components/KenBurns.js";
import { TextReveal } from "../components/TextReveal.js";
import { fadeIn, fadeOut, scaleReveal, slideIn } from "../lib/presets.js";
import type { EventIntroProps } from "../lib/types.js";

export const EventIntro: React.FC<EventIntroProps> = ({
  eventName,
  eventTagline,
  eventDate,
  eventVenue,
  conferenceName,
  speakers,
  artwork,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps, width, height } = useVideoConfig();
  const isLandscape = width > height;
  const isPortrait = height > width;

  // Pick best artwork for the format
  const heroArtwork = isPortrait
    ? artwork.tall || artwork.square || artwork.wide || artwork.tile || ""
    : artwork.wide || artwork.square || artwork.tall || artwork.tile || "";

  // Timeline (in frames)
  const phase1End = Math.floor(fps * 3.5);   // Artwork reveal
  const phase2Start = Math.floor(fps * 2);    // Title starts appearing
  const phase3Start = Math.floor(fps * 5);    // Speakers
  const phase4Start = Math.floor(fps * 8.5);  // Final branding
  const fadeOutStart = durationInFrames - Math.floor(fps * 1.2);

  const globalFadeOut = fadeOut(frame, fadeOutStart, Math.floor(fps * 1.2));
  const openingFade = fadeIn(frame, 0, Math.floor(fps * 0.8));

  return (
    <AbsoluteFill style={{ backgroundColor: theme.colors.background }}>
      <div style={{ opacity: globalFadeOut, width: "100%", height: "100%" }}>

        {/* Layer 1: Hero artwork with ken burns */}
        <Sequence from={0} durationInFrames={durationInFrames}>
          <AbsoluteFill style={{ opacity: openingFade }}>
            <KenBurns
              src={heroArtwork}
              durationInFrames={durationInFrames}
              zoomFrom={1.05}
              zoomTo={1.2}
              panX={isLandscape ? -25 : -10}
              panY={-12}
            />
          </AbsoluteFill>
        </Sequence>

        {/* Layer 2: Cinematic gradient overlays */}
        <AbsoluteFill style={{ pointerEvents: "none" }}>
          {/* Bottom gradient for text readability */}
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: "65%",
              background: `linear-gradient(transparent 0%, ${theme.colors.background}99 40%, ${theme.colors.background}ee 70%, ${theme.colors.background} 100%)`,
            }}
          />
          {/* Top vignette */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: "30%",
              background: `linear-gradient(${theme.colors.background}88, transparent)`,
            }}
          />
          {/* Side vignette for landscape */}
          {isLandscape && (
            <div
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                bottom: 0,
                width: "20%",
                background: `linear-gradient(to right, ${theme.colors.background}66, transparent)`,
              }}
            />
          )}
        </AbsoluteFill>

        {/* Layer 3: Conference name (top) */}
        <Sequence from={Math.floor(fps * 1)} durationInFrames={durationInFrames}>
          <div
            style={{
              position: "absolute",
              top: isPortrait ? 60 : 36,
              left: isPortrait ? 40 : 48,
              zIndex: 10,
            }}
          >
            <TextReveal
              text={conferenceName.toUpperCase()}
              startFrame={0}
              durationFrames={20}
              fontSize={isPortrait ? 16 : 14}
              color={theme.colors.accent}
              fontFamily={theme.typography.bodyFont}
              fontWeight={600}
              slideFromX={20}
              style={{ letterSpacing: 3 }}
            />
          </div>
        </Sequence>

        {/* Layer 4: Accent line that wipes in */}
        <Sequence from={Math.floor(fps * 1.5)} durationInFrames={durationInFrames}>
          {(() => {
            const lineProgress = fadeIn(frame - Math.floor(fps * 1.5), 0, 25);
            return (
              <div
                style={{
                  position: "absolute",
                  top: isPortrait ? 90 : 58,
                  left: isPortrait ? 40 : 48,
                  width: isPortrait ? 60 : 50,
                  height: 3,
                  background: theme.colors.accent,
                  transform: `scaleX(${lineProgress})`,
                  transformOrigin: "left",
                  zIndex: 10,
                }}
              />
            );
          })()}
        </Sequence>

        {/* Layer 5: Event title and details */}
        <Sequence from={phase2Start} durationInFrames={durationInFrames - phase2Start}>
          <div
            style={{
              position: "absolute",
              bottom: isPortrait ? "28%" : "12%",
              left: isPortrait ? 40 : 48,
              right: isPortrait ? 40 : "40%",
              zIndex: 10,
            }}
          >
            <TextReveal
              text={eventName}
              startFrame={0}
              durationFrames={30}
              fontSize={isPortrait ? 42 : 52}
              color={theme.colors.text}
              fontFamily={theme.typography.headingFont}
              fontWeight={800}
              slideFromX={30}
              style={{ lineHeight: 1.1 }}
            />
            {eventTagline && (
              <TextReveal
                text={eventTagline}
                startFrame={18}
                durationFrames={22}
                fontSize={isPortrait ? 18 : 22}
                color={theme.colors.accent}
                fontFamily={theme.typography.bodyFont}
                fontWeight={400}
                slideFromX={20}
                style={{ marginTop: 14, lineHeight: 1.4 }}
              />
            )}

            {/* Date and venue row */}
            <div style={{ display: "flex", gap: 16, alignItems: "center", marginTop: 20 }}>
              <TextReveal
                text={eventDate}
                startFrame={28}
                durationFrames={18}
                fontSize={isPortrait ? 16 : 18}
                color={theme.colors.text}
                fontFamily={theme.typography.bodyFont}
                fontWeight={500}
                slideFromX={15}
                style={{ opacity: 0.9 }}
              />
              {eventVenue && (
                <>
                  <TextReveal
                    text="·"
                    startFrame={30}
                    durationFrames={10}
                    fontSize={18}
                    color={theme.colors.accent}
                    fontFamily={theme.typography.bodyFont}
                    fontWeight={700}
                    slideFromX={0}
                  />
                  <TextReveal
                    text={eventVenue}
                    startFrame={32}
                    durationFrames={18}
                    fontSize={isPortrait ? 16 : 18}
                    color={theme.colors.text}
                    fontFamily={theme.typography.bodyFont}
                    fontWeight={400}
                    slideFromX={15}
                    style={{ opacity: 0.7 }}
                  />
                </>
              )}
            </div>
          </div>
        </Sequence>

        {/* Layer 6: Speaker photos */}
        {speakers.length > 0 && (
          <Sequence from={phase3Start} durationInFrames={durationInFrames - phase3Start}>
            <div
              style={{
                position: "absolute",
                ...(isPortrait
                  ? { bottom: "8%", left: 40, right: 40 }
                  : { top: "20%", right: 48 }),
                display: "flex",
                flexDirection: isPortrait ? "row" : "column",
                gap: isPortrait ? 16 : 14,
                zIndex: 10,
              }}
            >
              {speakers.slice(0, isPortrait ? 4 : 3).map((speaker, i) => {
                const entryDelay = i * 8;
                const opacity = fadeIn(frame - phase3Start, entryDelay, 18);
                const scale = scaleReveal(frame - phase3Start, entryDelay, 18);
                const tx = slideIn(frame - phase3Start, entryDelay, 18, 20);

                return (
                  <div
                    key={speaker.name}
                    style={{
                      opacity,
                      transform: `scale(${scale}) translateX(${tx}px)`,
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      background: `${theme.colors.background}cc`,
                      backdropFilter: "blur(8px)",
                      borderRadius: 10,
                      padding: isPortrait ? "10px 14px" : "10px 18px",
                      borderLeft: `3px solid ${theme.colors.accent}`,
                      minWidth: isPortrait ? 0 : 220,
                    }}
                  >
                    {speaker.imagePath && (
                      <img
                        src={speaker.imagePath}
                        style={{
                          width: isPortrait ? 40 : 48,
                          height: isPortrait ? 40 : 48,
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: `2px solid ${theme.colors.accent}44`,
                        }}
                      />
                    )}
                    <div style={{ overflow: "hidden" }}>
                      <div
                        style={{
                          fontSize: isPortrait ? 14 : 16,
                          fontWeight: 600,
                          color: theme.colors.text,
                          fontFamily: theme.typography.headingFont,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {speaker.name}
                      </div>
                      {speaker.company && (
                        <div
                          style={{
                            fontSize: isPortrait ? 11 : 13,
                            color: theme.colors.text,
                            opacity: 0.6,
                            fontFamily: theme.typography.bodyFont,
                            whiteSpace: "nowrap",
                          }}
                        >
                          {speaker.title ? `${speaker.title}, ` : ""}{speaker.company}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Sequence>
        )}

        {/* Layer 7: Bottom accent bar */}
        <Sequence from={Math.floor(fps * 0.5)} durationInFrames={durationInFrames}>
          {(() => {
            const barProgress = fadeIn(frame - Math.floor(fps * 0.5), 0, 30);
            return (
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  left: 0,
                  right: 0,
                  height: 4,
                  background: `linear-gradient(90deg, ${theme.colors.accent}, ${theme.colors.primary}88, transparent)`,
                  transform: `scaleX(${barProgress})`,
                  transformOrigin: "left",
                  zIndex: 20,
                }}
              />
            );
          })()}
        </Sequence>
      </div>
    </AbsoluteFill>
  );
};
