import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  Easing,
} from "remotion";
import type { EventIntroProps } from "../lib/types.js";

/**
 * EventIntro — Marvel-style cinematic event intro (12s @ 30fps = 360 frames)
 *
 * Beat 1 (0–2s):     Rapid poster/slide montage — fast cuts, flash, scale punches
 * Beat 2 (2–3s):     Hero artwork slam — full screen, title PUNCHES in huge
 * Beat 3 (3–8.5s):   Speaker showcase — each speaker gets ~0.8s, full-bleed photo + name + title
 * Beat 4 (8.5–12s):  Final hold — hero art, event title, date, conference brand
 */
export const EventIntro: React.FC<EventIntroProps> = ({
  eventName,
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

  // Best artwork per format
  const heroArt = isPortrait
    ? artwork.tall || artwork.square || artwork.wide || artwork.tile || ""
    : artwork.wide || artwork.square || artwork.tall || artwork.tile || "";

  // Build montage reel — interleave posters and holding slides for variety
  const montageReel: Array<{ url: string; fit: "contain" | "cover" }> = [];
  const p = posterUrls.slice(0, 6);
  const h = holdingSlideUrls.slice(0, 4);
  for (let i = 0; i < Math.max(p.length, h.length); i++) {
    if (i < p.length) montageReel.push({ url: p[i], fit: "contain" });
    if (i < h.length) montageReel.push({ url: h[i], fit: "cover" });
  }
  const montage = montageReel.slice(0, 8);

  // ═══════════════════ TIMING ═══════════════════
  const MONTAGE_END = Math.floor(fps * 2);
  const HERO_START = Math.floor(fps * 2);
  const TITLE_START = Math.floor(fps * 2.3);
  const SPEAKERS_START = Math.floor(fps * 3.2);
  const SPEAKER_BEAT = Math.floor(fps * 0.75); // frames per speaker
  const FINAL_START = Math.floor(fps * 8.5);
  const FADE_OUT_START = durationInFrames - Math.floor(fps * 0.8);

  // ═══════════════════ UTILS ═══════════════════
  const clamp = (f: number, from: number, dur: number, a: number, b: number, easing = Easing.out(Easing.cubic)) =>
    interpolate(f, [from, from + dur], [a, b], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });

  const globalFade = frame > FADE_OUT_START
    ? clamp(frame, FADE_OUT_START, Math.floor(fps * 0.8), 1, 0, Easing.in(Easing.cubic))
    : 1;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000", overflow: "hidden" }}>
      <div style={{ opacity: globalFade, width: "100%", height: "100%" }}>

        {/* ═══════════ BEAT 1: RAPID MONTAGE ═══════════ */}
        {montage.length > 0 && (
          <Sequence from={0} durationInFrames={MONTAGE_END + 3}>
            <AbsoluteFill>
              {montage.map((img, i) => {
                const dur = Math.floor(MONTAGE_END / montage.length);
                const s = i * dur;
                if (frame < s || frame >= s + dur) return null;
                const lf = frame - s;

                // Each image: slam in with scale, slight rotation, then cut
                const scale = interpolate(lf, [0, dur], [1.25, 1.05], {
                  extrapolateRight: "clamp",
                  easing: Easing.out(Easing.exp),
                });
                const rotation = interpolate(lf, [0, dur], [i % 2 === 0 ? 2 : -2, 0], {
                  extrapolateRight: "clamp",
                  easing: Easing.out(Easing.cubic),
                });
                const imgOpacity = lf === 0 ? 0 : 1;

                return (
                  <AbsoluteFill key={i} style={{ backgroundColor: theme.colors.background }}>
                    <img
                      src={img.url}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: img.fit,
                        transform: `scale(${scale}) rotate(${rotation}deg)`,
                        opacity: imgOpacity,
                      }}
                    />
                    {/* WHITE FLASH on every cut */}
                    <AbsoluteFill
                      style={{
                        backgroundColor: "#fff",
                        opacity: clamp(lf, 0, 3, 0.7, 0),
                      }}
                    />
                  </AbsoluteFill>
                );
              })}

              {/* Conference name overlaid during montage */}
              <div
                style={{
                  position: "absolute",
                  bottom: isPortrait ? 80 : 50,
                  left: 0,
                  right: 0,
                  textAlign: "center",
                  zIndex: 10,
                  opacity: clamp(frame, Math.floor(fps * 0.3), 10, 0, 1),
                }}
              >
                <div style={{
                  display: "inline-block",
                  padding: "8px 32px",
                  background: `${theme.colors.background}cc`,
                  backdropFilter: "blur(8px)",
                  borderRadius: 4,
                }}>
                  <span style={{
                    fontSize: isPortrait ? 20 : 22,
                    fontWeight: 700,
                    color: theme.colors.accent,
                    fontFamily: theme.typography.bodyFont,
                    letterSpacing: 6,
                    textTransform: "uppercase",
                  }}>
                    {conferenceName}
                  </span>
                </div>
              </div>
            </AbsoluteFill>
          </Sequence>
        )}

        {/* ═══════════ BEAT 2: HERO ART + TITLE SLAM ═══════════ */}
        <Sequence from={HERO_START} durationInFrames={durationInFrames - HERO_START}>
          <AbsoluteFill>
            {/* Hero artwork — slow zoom */}
            <AbsoluteFill style={{ opacity: clamp(frame, HERO_START, 8, 0, 1) }}>
              <img
                src={heroArt}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  transform: `scale(${interpolate(frame - HERO_START, [0, durationInFrames - HERO_START], [1.0, 1.1], { extrapolateRight: "clamp" })})`,
                }}
              />
            </AbsoluteFill>

            {/* Heavy gradient overlay */}
            <AbsoluteFill style={{
              background: isPortrait
                ? `linear-gradient(to top, ${theme.colors.background} 0%, ${theme.colors.background}ee 30%, ${theme.colors.background}99 55%, transparent 85%)`
                : `linear-gradient(160deg, ${theme.colors.background}ee 0%, ${theme.colors.background}cc 35%, ${theme.colors.background}66 55%, transparent 80%)`,
            }} />
          </AbsoluteFill>
        </Sequence>

        {/* Title slam */}
        <Sequence from={TITLE_START} durationInFrames={durationInFrames - TITLE_START}>
          {(() => {
            const lf = frame - TITLE_START;
            const titleScale = interpolate(lf, [0, 6], [1.5, 1], {
              extrapolateLeft: "clamp", extrapolateRight: "clamp",
              easing: Easing.out(Easing.back(1.4)),
            });
            const titleOp = clamp(frame, TITLE_START, 4, 0, 1);

            // Slide up when speakers start
            const lift = frame > SPEAKERS_START
              ? clamp(frame, SPEAKERS_START, 15, 0, isPortrait ? -80 : -40)
              : 0;
            // Fade title during speaker section, bring back for final
            const titleFade = frame >= SPEAKERS_START && frame < FINAL_START
              ? clamp(frame, SPEAKERS_START, 12, 1, 0.3)
              : frame >= FINAL_START
                ? clamp(frame, FINAL_START, 10, 0.3, 1)
                : 1;

            return (
              <div style={{
                position: "absolute",
                bottom: isPortrait ? "30%" : "15%",
                left: isPortrait ? 28 : 48,
                right: isPortrait ? 28 : "30%",
                zIndex: 10,
                opacity: titleOp * titleFade,
                transform: `scale(${titleScale}) translateY(${lift}px)`,
                transformOrigin: "bottom left",
              }}>
                {/* Accent bar */}
                <div style={{
                  width: 60,
                  height: 5,
                  background: theme.colors.accent,
                  marginBottom: 18,
                  transform: `scaleX(${clamp(frame, TITLE_START + 3, 12, 0, 1)})`,
                  transformOrigin: "left",
                }} />
                <div style={{
                  fontSize: isPortrait ? 56 : 72,
                  fontWeight: 900,
                  color: theme.colors.text,
                  fontFamily: theme.typography.headingFont,
                  lineHeight: 1.0,
                  textShadow: `0 4px 40px rgba(0,0,0,0.9), 0 0 80px ${theme.colors.background}`,
                }}>
                  {eventName}
                </div>
              </div>
            );
          })()}
        </Sequence>

        {/* ═══════════ BEAT 3: SPEAKER SHOWCASE ═══════════ */}
        {speakers.length > 0 && speakers.slice(0, 7).map((speaker, i) => {
          const sStart = SPEAKERS_START + i * SPEAKER_BEAT;
          const sEnd = sStart + SPEAKER_BEAT;

          return (
            <Sequence key={speaker.name} from={sStart} durationInFrames={SPEAKER_BEAT + 4}>
              {/* Holding slide as full background for this speaker's beat */}
              {speaker.holdingSlideUrl && (() => {
                const lf = frame - sStart;
                const slideOp = interpolate(lf, [0, 3, SPEAKER_BEAT - 2, SPEAKER_BEAT], [0, 0.6, 0.6, 0], {
                  extrapolateLeft: "clamp", extrapolateRight: "clamp",
                });
                const slideScale = interpolate(lf, [0, SPEAKER_BEAT], [1.05, 1.12], {
                  extrapolateRight: "clamp",
                });
                return (
                  <AbsoluteFill style={{ opacity: slideOp, zIndex: 14 }}>
                    <img
                      src={speaker.holdingSlideUrl}
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        transform: `scale(${slideScale})`,
                      }}
                    />
                    {/* Darken overlay so speaker card pops */}
                    <AbsoluteFill style={{
                      background: `linear-gradient(${isPortrait ? "to top" : "to right"}, ${theme.colors.background}ee 30%, ${theme.colors.background}88 60%, transparent 100%)`,
                    }} />
                  </AbsoluteFill>
                );
              })()}

              {(() => {
                const lf = frame - sStart;

                // Punch in, hold, cut
                const scale = interpolate(lf, [0, 5, SPEAKER_BEAT], [1.3, 1, 0.98], {
                  extrapolateLeft: "clamp", extrapolateRight: "clamp",
                  easing: Easing.out(Easing.cubic),
                });
                const opacity = interpolate(lf, [0, 2, SPEAKER_BEAT - 2, SPEAKER_BEAT], [0, 1, 1, 0], {
                  extrapolateLeft: "clamp", extrapolateRight: "clamp",
                });
                const slideX = interpolate(lf, [0, 8], [60, 0], {
                  extrapolateLeft: "clamp", extrapolateRight: "clamp",
                  easing: Easing.out(Easing.exp),
                });

                return (
                  <div style={{
                    position: "absolute",
                    ...(isPortrait
                      ? { bottom: "8%", left: 28, right: 28 }
                      : { bottom: "12%", left: 48, right: 48 }),
                    zIndex: 20,
                    opacity,
                    display: "flex",
                    alignItems: "center",
                    gap: isPortrait ? 24 : 32,
                    background: `${theme.colors.background}dd`,
                    backdropFilter: "blur(20px)",
                    borderRadius: 18,
                    padding: isPortrait ? "24px 28px" : "32px 40px",
                    borderLeft: `6px solid ${theme.colors.accent}`,
                    boxShadow: `0 8px 40px ${theme.colors.background}, 0 0 60px ${theme.colors.accent}22`,
                    transform: `scale(${scale}) translateX(${slideX}px)`,
                  }}>
                    {speaker.imagePath && (
                      <img
                        src={speaker.imagePath}
                        style={{
                          width: isPortrait ? 90 : 110,
                          height: isPortrait ? 90 : 110,
                          borderRadius: "50%",
                          objectFit: "cover",
                          border: `3px solid ${theme.colors.accent}`,
                          flexShrink: 0,
                          boxShadow: `0 0 30px ${theme.colors.accent}44`,
                        }}
                      />
                    )}
                    <div>
                      <div style={{
                        fontSize: isPortrait ? 36 : 44,
                        fontWeight: 800,
                        color: theme.colors.text,
                        fontFamily: theme.typography.headingFont,
                        textShadow: "0 2px 10px rgba(0,0,0,0.5)",
                      }}>
                        {speaker.name}
                      </div>
                      {(speaker.title || speaker.company) && (
                        <div style={{
                          fontSize: isPortrait ? 20 : 24,
                          color: theme.colors.accent,
                          fontFamily: theme.typography.bodyFont,
                          fontWeight: 500,
                          marginTop: 6,
                        }}>
                          {speaker.title && speaker.company
                            ? speaker.title
                            : speaker.title || speaker.company}
                        </div>
                      )}
                      {speaker.company && speaker.title && (
                        <div style={{
                          fontSize: isPortrait ? 18 : 22,
                          color: theme.colors.text,
                          fontFamily: theme.typography.bodyFont,
                          opacity: 0.7,
                          marginTop: 3,
                        }}>
                          {speaker.company}
                        </div>
                      )}
                      {speaker.talkTitle && (
                        <div style={{
                          fontSize: isPortrait ? 15 : 18,
                          color: theme.colors.text,
                          fontFamily: theme.typography.bodyFont,
                          fontStyle: "italic",
                          opacity: 0.5,
                          marginTop: 6,
                        }}>
                          "{speaker.talkTitle}"
                        </div>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Accent flash on speaker entrance */}
              {(() => {
                const lf = frame - sStart;
                return lf < 3 ? (
                  <AbsoluteFill style={{
                    backgroundColor: theme.colors.accent,
                    opacity: interpolate(lf, [0, 3], [0.2, 0], { extrapolateRight: "clamp" }),
                    zIndex: 19,
                  }} />
                ) : null;
              })()}
            </Sequence>
          );
        })}

        {/* ═══════════ BEAT 4: FINAL CARD ═══════════ */}
        <Sequence from={FINAL_START} durationInFrames={durationInFrames - FINAL_START}>
          {(() => {
            const lf = frame - FINAL_START;
            const cardOp = clamp(frame, FINAL_START, 12, 0, 1);

            return (
              <div style={{
                position: "absolute",
                bottom: isPortrait ? "5%" : "8%",
                left: isPortrait ? 28 : 48,
                right: isPortrait ? 28 : "auto",
                zIndex: 25,
                opacity: cardOp,
              }}>
                {/* Date + venue */}
                <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                  <div style={{
                    fontSize: isPortrait ? 24 : 28,
                    fontWeight: 700,
                    color: theme.colors.text,
                    fontFamily: theme.typography.headingFont,
                    textShadow: "0 2px 20px rgba(0,0,0,0.8)",
                  }}>
                    {eventDate}
                  </div>
                  {eventVenue && (
                    <>
                      <div style={{
                        width: 8, height: 8, borderRadius: "50%",
                        background: theme.colors.accent,
                      }} />
                      <div style={{
                        fontSize: isPortrait ? 22 : 26,
                        fontWeight: 500,
                        color: theme.colors.text,
                        fontFamily: theme.typography.bodyFont,
                        opacity: 0.85,
                        textShadow: "0 2px 20px rgba(0,0,0,0.8)",
                      }}>
                        {eventVenue}
                      </div>
                    </>
                  )}
                </div>
                {/* Conference brand */}
                <div style={{
                  fontSize: isPortrait ? 16 : 18,
                  color: theme.colors.accent,
                  fontFamily: theme.typography.bodyFont,
                  fontWeight: 700,
                  letterSpacing: 4,
                  textTransform: "uppercase",
                  marginTop: 10,
                  opacity: clamp(frame, FINAL_START + 8, 12, 0, 0.9),
                }}>
                  {conferenceName}
                </div>
              </div>
            );
          })()}
        </Sequence>

        {/* ═══════════ BOTTOM ACCENT BAR ═══════════ */}
        <div style={{
          position: "absolute",
          bottom: 0, left: 0, right: 0,
          height: 5,
          background: `linear-gradient(90deg, ${theme.colors.accent}, ${theme.colors.primary}66, transparent)`,
          transform: `scaleX(${clamp(frame, 3, 25, 0, 1)})`,
          transformOrigin: "left",
          zIndex: 30,
        }} />
      </div>
    </AbsoluteFill>
  );
};
