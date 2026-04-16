import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  Easing,
} from "remotion";
import { KenBurns } from "../components/KenBurns.js";
import type { EventIntroProps } from "../lib/types.js";

/**
 * EventIntro — 10-15s cinematic event intro
 *
 * Structure (for 12s / 360 frames @ 30fps):
 *   Phase 1 (0-2.5s):    Quick poster montage — 3-4 posters flash with hard cuts, scale, blur
 *   Phase 2 (2-5s):      Hero artwork reveal — wide/tall artwork sweeps in, big event title slams on
 *   Phase 3 (4.5-9s):    Speaker showcase — each speaker gets a beat, photo + name + title, punchy
 *   Phase 4 (8.5-12s):   Final card — event name, date, venue, conference branding, hold
 */
export const EventIntro: React.FC<EventIntroProps> = ({
  eventName,
  eventTagline,
  eventDate,
  eventVenue,
  conferenceName,
  speakers,
  artwork,
  posterUrls,
  holdingSlideUrls,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps, width, height } = useVideoConfig();
  const isPortrait = height > width;

  // Artwork selection
  const heroArt = isPortrait
    ? artwork.tall || artwork.square || artwork.wide || artwork.tile || ""
    : artwork.wide || artwork.square || artwork.tall || artwork.tile || "";

  // Combine posters and holding slides for montage, interleave them
  const allMontageImages: Array<{ url: string; fit: "contain" | "cover" }> = [];
  const posters = posterUrls.slice(0, 3);
  const slides = holdingSlideUrls.slice(0, 3);
  for (let i = 0; i < Math.max(posters.length, slides.length); i++) {
    if (i < posters.length) allMontageImages.push({ url: posters[i], fit: "contain" });
    if (i < slides.length) allMontageImages.push({ url: slides[i], fit: "cover" });
  }
  const montageImages = allMontageImages.slice(0, 6);
  const hasMontage = montageImages.length > 0;

  // --- TIMING ---
  const montageEnd = Math.floor(fps * 2.5);
  const heroStart = Math.floor(fps * 2);
  const titleStart = Math.floor(fps * 2.8);
  const speakerStart = Math.floor(fps * 4.5);
  const speakerDuration = Math.floor(fps * 1.2); // per speaker
  const finalStart = Math.floor(fps * 8.5);
  const fadeOutStart = durationInFrames - Math.floor(fps * 1);

  // --- HELPERS ---
  const ease = (f: number, from: number, dur: number, a: number, b: number) =>
    interpolate(f, [from, from + dur], [a, b], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });

  const easeIn = (f: number, from: number, dur: number, a: number, b: number) =>
    interpolate(f, [from, from + dur], [a, b], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.in(Easing.cubic),
    });

  const globalFade = frame > fadeOutStart
    ? easeIn(frame, fadeOutStart, Math.floor(fps * 1), 1, 0)
    : 1;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000", overflow: "hidden" }}>
      <div style={{ opacity: globalFade, width: "100%", height: "100%" }}>

        {/* ============ PHASE 1: POSTER MONTAGE ============ */}
        {hasMontage && (
          <Sequence from={0} durationInFrames={montageEnd + 5}>
            <AbsoluteFill>
              {montageImages.map((img, i) => {
                const sliceDur = Math.floor(montageEnd / montageImages.length);
                const start = i * sliceDur;
                const end = start + sliceDur;
                const isActive = frame >= start && frame < end;
                if (!isActive) return null;

                const localFrame = frame - start;
                const scale = interpolate(localFrame, [0, sliceDur], [1.05, 1.18], {
                  extrapolateRight: "clamp",
                });
                const opacity = localFrame < 2
                  ? interpolate(localFrame, [0, 2], [0, 1], { extrapolateRight: "clamp" })
                  : localFrame > sliceDur - 2
                    ? interpolate(localFrame, [sliceDur - 2, sliceDur], [1, 0], { extrapolateRight: "clamp" })
                    : 1;

                return (
                  <AbsoluteFill key={i} style={{ opacity, backgroundColor: theme.colors.background }}>
                    <img
                      src={img.url}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: img.fit,
                        transform: `scale(${scale})`,
                      }}
                    />
                    {/* Flash overlay on cut */}
                    {localFrame < 2 && (
                      <AbsoluteFill
                        style={{
                          backgroundColor: theme.colors.accent,
                          opacity: interpolate(localFrame, [0, 2], [0.3, 0], { extrapolateRight: "clamp" }),
                        }}
                      />
                    )}
                  </AbsoluteFill>
                );
              })}

              {/* Poster montage overlay text */}
              <div
                style={{
                  position: "absolute",
                  bottom: isPortrait ? "12%" : "10%",
                  left: isPortrait ? 32 : 48,
                  zIndex: 5,
                  opacity: ease(frame, Math.floor(fps * 0.5), 15, 0, 1),
                }}
              >
                <div
                  style={{
                    fontSize: isPortrait ? 14 : 16,
                    color: theme.colors.accent,
                    fontFamily: theme.typography.bodyFont,
                    fontWeight: 600,
                    letterSpacing: 4,
                    textTransform: "uppercase",
                  }}
                >
                  {conferenceName}
                </div>
              </div>
            </AbsoluteFill>
          </Sequence>
        )}

        {/* ============ PHASE 2: HERO ARTWORK + TITLE SLAM ============ */}
        <Sequence from={heroStart} durationInFrames={durationInFrames - heroStart}>
          <AbsoluteFill>
            {/* Hero art with ken burns */}
            <AbsoluteFill style={{ opacity: ease(frame, heroStart, 12, 0, 1) }}>
              <KenBurns
                src={heroArt}
                durationInFrames={durationInFrames - heroStart}
                zoomFrom={1.0}
                zoomTo={1.12}
                panX={isPortrait ? -8 : -20}
                panY={-8}
              />
            </AbsoluteFill>

            {/* Dark overlay for text contrast */}
            <AbsoluteFill
              style={{
                background: `linear-gradient(
                  ${isPortrait ? "to top" : "160deg"},
                  ${theme.colors.background} 0%,
                  ${theme.colors.background}dd 25%,
                  ${theme.colors.background}88 50%,
                  transparent 80%
                )`,
              }}
            />
          </AbsoluteFill>
        </Sequence>

        {/* Title slam */}
        <Sequence from={titleStart} durationInFrames={durationInFrames - titleStart}>
          {(() => {
            const localF = frame - titleStart;
            const titleScale = interpolate(localF, [0, 8], [1.3, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: Easing.out(Easing.back(1.1)),
            });
            const titleOpacity = ease(frame, titleStart, 6, 0, 1);
            const titleY = ease(frame, titleStart, 12, 30, 0);

            // When speakers appear, slide title up
            const titleLift = frame > speakerStart
              ? ease(frame, speakerStart, 20, 0, isPortrait ? -40 : -20)
              : 0;

            return (
              <div
                style={{
                  position: "absolute",
                  bottom: isPortrait ? "35%" : "18%",
                  left: isPortrait ? 32 : 48,
                  right: isPortrait ? 32 : "35%",
                  zIndex: 10,
                  opacity: titleOpacity,
                  transform: `scale(${titleScale}) translateY(${titleY + titleLift}px)`,
                  transformOrigin: "bottom left",
                }}
              >
                {/* Accent line */}
                <div
                  style={{
                    width: 50,
                    height: 4,
                    background: theme.colors.accent,
                    marginBottom: 16,
                    transform: `scaleX(${ease(frame, titleStart + 4, 15, 0, 1)})`,
                    transformOrigin: "left",
                  }}
                />
                <div
                  style={{
                    fontSize: isPortrait ? 48 : 58,
                    fontWeight: 900,
                    color: theme.colors.text,
                    fontFamily: theme.typography.headingFont,
                    lineHeight: 1.05,
                    textShadow: "0 4px 30px rgba(0,0,0,0.8)",
                  }}
                >
                  {eventName}
                </div>
              </div>
            );
          })()}
        </Sequence>

        {/* ============ PHASE 3: SPEAKER SHOWCASE ============ */}
        {speakers.length > 0 && (
          <Sequence from={speakerStart} durationInFrames={finalStart - speakerStart + Math.floor(fps * 1)}>
            <div
              style={{
                position: "absolute",
                ...(isPortrait
                  ? { bottom: "8%", left: 32, right: 32 }
                  : { bottom: "18%", right: 48, top: "20%" }),
                zIndex: 15,
                display: "flex",
                flexDirection: isPortrait ? "row" : "column",
                gap: isPortrait ? 14 : 14,
                flexWrap: isPortrait ? "wrap" : "nowrap",
                justifyContent: isPortrait ? "center" : "flex-start",
              }}
            >
              {speakers.slice(0, isPortrait ? 5 : 4).map((speaker, i) => {
                const entryFrame = speakerStart + i * Math.floor(speakerDuration * 0.4);
                const localF = frame - entryFrame;
                const opacity = interpolate(localF, [0, 10], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                });
                const scale = interpolate(localF, [0, 10], [0.7, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.out(Easing.back(1.5)),
                });
                const slideX = interpolate(localF, [0, 12], [isPortrait ? 0 : 40, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.out(Easing.cubic),
                });
                const slideY = interpolate(localF, [0, 12], [isPortrait ? 20 : 0, 0], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: Easing.out(Easing.cubic),
                });

                return (
                  <div
                    key={speaker.name}
                    style={{
                      opacity,
                      transform: `scale(${scale}) translate(${slideX}px, ${slideY}px)`,
                      display: "flex",
                      alignItems: "center",
                      gap: isPortrait ? 14 : 18,
                      background: `${theme.colors.background}dd`,
                      backdropFilter: "blur(12px)",
                      borderRadius: 14,
                      padding: isPortrait ? "14px 18px" : "18px 24px",
                      borderLeft: `4px solid ${theme.colors.accent}`,
                      boxShadow: `0 4px 20px ${theme.colors.background}88`,
                    }}
                  >
                    {speaker.imagePath && (
                      <img
                        src={speaker.imagePath}
                        style={{
                          width: isPortrait ? 64 : 72,
                          height: isPortrait ? 64 : 72,
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: `3px solid ${theme.colors.accent}88`,
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <div>
                      <div
                        style={{
                          fontSize: isPortrait ? 22 : 26,
                          fontWeight: 700,
                          color: theme.colors.text,
                          fontFamily: theme.typography.headingFont,
                        }}
                      >
                        {speaker.name}
                      </div>
                      {(speaker.title || speaker.company) && (
                        <div
                          style={{
                            fontSize: isPortrait ? 15 : 18,
                            color: theme.colors.accent,
                            fontFamily: theme.typography.bodyFont,
                            opacity: 0.9,
                            marginTop: 3,
                          }}
                        >
                          {speaker.title && speaker.company
                            ? `${speaker.title}, ${speaker.company}`
                            : speaker.title || speaker.company}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Sequence>
        )}

        {/* ============ PHASE 4: FINAL CARD ============ */}
        <Sequence from={finalStart} durationInFrames={durationInFrames - finalStart}>
          {(() => {
            const localF = frame - finalStart;
            const cardOpacity = ease(frame, finalStart, 15, 0, 1);

            return (
              <div
                style={{
                  position: "absolute",
                  bottom: isPortrait ? "5%" : "8%",
                  left: isPortrait ? 32 : 48,
                  zIndex: 20,
                  opacity: cardOpacity,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      fontSize: isPortrait ? 18 : 22,
                      fontWeight: 600,
                      color: theme.colors.text,
                      fontFamily: theme.typography.bodyFont,
                    }}
                  >
                    {eventDate}
                  </div>
                  {eventVenue && (
                    <>
                      <div
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: theme.colors.accent,
                        }}
                      />
                      <div
                        style={{
                          fontSize: isPortrait ? 18 : 22,
                          fontWeight: 400,
                          color: theme.colors.text,
                          fontFamily: theme.typography.bodyFont,
                          opacity: 0.8,
                        }}
                      >
                        {eventVenue}
                      </div>
                    </>
                  )}
                </div>
                <div
                  style={{
                    fontSize: isPortrait ? 13 : 15,
                    color: theme.colors.accent,
                    fontFamily: theme.typography.bodyFont,
                    fontWeight: 600,
                    letterSpacing: 3,
                    textTransform: "uppercase",
                    marginTop: 8,
                    opacity: ease(frame, finalStart + 10, 15, 0, 0.8),
                  }}
                >
                  {conferenceName}
                </div>
              </div>
            );
          })()}
        </Sequence>

        {/* ============ ACCENT BAR ============ */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 4,
            background: `linear-gradient(90deg, ${theme.colors.accent}, ${theme.colors.primary}88, transparent)`,
            transform: `scaleX(${ease(frame, 5, 30, 0, 1)})`,
            transformOrigin: "left",
            zIndex: 30,
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
