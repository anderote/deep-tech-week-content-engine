import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  Easing,
  Img,
} from "remotion";
import type { EventIntroProps } from "../lib/types.js";

/**
 * EventIntro — Sci-fi comic book style event intro
 *
 * Beat 1 (0–4s):       Comic page spread of posters at perspective angle → DTW logo fade → event title
 * Beat 2 (4s–N):       Speaker showcase — holding slide BG + talk title + speaker info (2s each)
 * Beat 3 (final 3s):   "Presented by" sponsor close (if sponsors exist)
 *
 * Duration is dynamic: 10s base + 2s per speaker + 3s if sponsors
 */

const FONTS_CSS = `
@import url('https://fonts.googleapis.com/css2?family=Bangers&family=Share+Tech+Mono&family=Bebas+Neue&display=swap');
`;

export const EventIntro: React.FC<EventIntroProps> = ({
  eventName,
  eventDate,
  eventVenue,
  conferenceName,
  conferenceLogoUrl,
  speakers,
  posterUrls,
  sponsors,
  theme,
}) => {
  const frame = useCurrentFrame();
  const { durationInFrames, fps, width, height } = useVideoConfig();
  const isPortrait = height > width;

  // ═══════════════════ TIMING ═══════════════════
  const BEAT1_END = Math.floor(fps * 4);          // Comic panels + logo + title
  const SPEAKER_DURATION = Math.floor(fps * 2);   // 2s per speaker
  const BEAT2_START = BEAT1_END;
  const BEAT2_END = BEAT2_START + speakers.length * SPEAKER_DURATION;
  const BEAT3_START = BEAT2_END;
  const FADE_OUT_START = durationInFrames - Math.floor(fps * 0.8);

  // ═══════════════════ UTILS ═══════════════════
  const ease = (
    f: number, from: number, dur: number,
    a: number, b: number,
    easing = Easing.out(Easing.cubic)
  ) => interpolate(f, [from, from + dur], [a, b], {
    extrapolateLeft: "clamp", extrapolateRight: "clamp", easing,
  });

  const globalFade = frame > FADE_OUT_START
    ? ease(frame, FADE_OUT_START, Math.floor(fps * 0.8), 1, 0, Easing.in(Easing.cubic))
    : 1;

  // ═══════════════════ SUB-TIMING BEAT 1 ═══════════════════
  const PANELS_IN = 0;
  const PANELS_HOLD = Math.floor(fps * 1.8);
  const LOGO_START = Math.floor(fps * 1.8);
  const LOGO_HOLD = Math.floor(fps * 1.0);
  const TITLE_START = Math.floor(fps * 2.8);

  // Use ALL published posters
  const posters = posterUrls;

  // Grid layout adapts to poster count — fills the entire screen
  const getGridLayout = (count: number) => {
    if (count <= 1) return { cols: "1fr", rows: "1fr" };
    if (count === 2) return { cols: "1fr 1fr", rows: "1fr" };
    if (count === 3) return { cols: "2fr 1fr", rows: "1fr 1fr", spans: [{ gridRow: "1 / -1" }] };
    if (count === 4) return { cols: "1fr 1fr", rows: "1fr 1fr" };
    if (count <= 6) return { cols: "1fr 1fr 1fr", rows: "1fr 1fr" };
    if (count <= 9) return { cols: "1fr 1fr 1fr", rows: "1fr 1fr 1fr" };
    return { cols: "1fr 1fr 1fr 1fr", rows: "repeat(auto-fill, 1fr)" };
  };
  const grid = getGridLayout(posters.length) as { cols: string; rows: string; spans?: Array<Record<string, string>> };

  // Chromatic aberration text component
  const ChromaText: React.FC<{
    children: string;
    fontSize: number;
    color?: string;
    style?: React.CSSProperties;
    offsetScale?: number;
  }> = ({ children, fontSize, color = "#fff", style = {}, offsetScale = 1 }) => {
    const ox = 3 * offsetScale;
    const oy = 2 * offsetScale;
    return (
      <div style={{ position: "relative", ...style }}>
        <div style={{
          position: "absolute", top: 0, left: 0,
          fontFamily: "'Bangers', cursive", fontSize, color: "transparent",
          textShadow: `${-ox}px ${-oy}px 0 rgba(0,240,255,0.35)`,
          letterSpacing: Math.max(3, fontSize * 0.06),
          lineHeight: 1.05,
        }}>{children}</div>
        <div style={{
          position: "absolute", top: 0, left: 0,
          fontFamily: "'Bangers', cursive", fontSize, color: "transparent",
          textShadow: `${ox}px ${oy}px 0 rgba(255,0,102,0.35)`,
          letterSpacing: Math.max(3, fontSize * 0.06),
          lineHeight: 1.05,
        }}>{children}</div>
        <div style={{
          position: "relative",
          fontFamily: "'Bangers', cursive", fontSize, color,
          letterSpacing: Math.max(3, fontSize * 0.06),
          textShadow: "0 4px 30px rgba(0,0,0,0.8)",
          lineHeight: 1.05,
        }}>{children}</div>
      </div>
    );
  };

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a1a", overflow: "hidden" }}>
      <style>{FONTS_CSS}</style>
      <div style={{ opacity: globalFade, width: "100%", height: "100%" }}>

        {/* ═══════════ GLOBAL OVERLAYS ═══════════ */}
        {/* Halftone dot overlay */}
        <div style={{
          position: "absolute", inset: 0,
          background: "radial-gradient(circle, rgba(255,255,255,0.04) 1px, transparent 1px)",
          backgroundSize: "6px 6px",
          zIndex: 50, pointerEvents: "none",
        }} />
        {/* Scan lines */}
        <div style={{
          position: "absolute", inset: 0,
          background: "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.15) 2px, rgba(0,0,0,0.15) 4px)",
          zIndex: 51, pointerEvents: "none",
        }} />

        {/* ═══════════ BEAT 1: COMIC PAGE + LOGO + TITLE ═══════════ */}
        <Sequence from={0} durationInFrames={BEAT1_END + Math.floor(fps * 0.5)}>
          <AbsoluteFill>

            {/* ── Stage A: Full-screen comic book panel grid ── */}
            {posters.length > 0 && (() => {
              const pageOpacity = ease(frame, PANELS_IN, 12, 0, 1);
              const pageRecede = frame > LOGO_START
                ? ease(frame, LOGO_START, 15, 1, 0)
                : 1;

              // Stagger panel reveals across the available time
              const panelStagger = Math.floor(PANELS_HOLD / Math.max(posters.length, 1));

              return (
                <AbsoluteFill style={{
                  opacity: pageOpacity * pageRecede,
                  zIndex: 5,
                }}>
                  {/* Off-white comic paper background */}
                  <AbsoluteFill style={{ background: "#f0ece4" }} />

                  {/* Full-screen panel grid */}
                  <div style={{
                    position: "absolute",
                    inset: 6,
                    display: "grid",
                    gridTemplateColumns: grid.cols,
                    gridTemplateRows: grid.rows,
                    gap: 5,
                  }}>
                    {posters.map((url, i) => {
                      const panelDelay = i * panelStagger;
                      const panelOp = ease(frame, panelDelay, 6, 0, 1);
                      const imgReveal = ease(frame, panelDelay + 3, 8, 0, 1);
                      // Subtle ken burns per panel
                      const panelScale = interpolate(
                        frame, [panelDelay, PANELS_HOLD + 20], [1.08, 1.0],
                        { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
                      );

                      return (
                        <div key={i} style={{
                          border: "4px solid #1a1a1a",
                          position: "relative",
                          overflow: "hidden",
                          opacity: panelOp,
                          ...(grid.spans?.[i] || {}),
                        }}>
                          <Img
                            src={url}
                            style={{
                              width: "100%", height: "100%",
                              objectFit: "cover",
                              opacity: imgReveal,
                              transform: `scale(${panelScale})`,
                            }}
                          />
                          {/* Halftone on poster for print feel */}
                          <div style={{
                            position: "absolute", inset: 0,
                            background: "radial-gradient(circle, rgba(0,0,0,0.1) 1px, transparent 1px)",
                            backgroundSize: "4px 4px",
                          }} />
                        </div>
                      );
                    })}
                  </div>

                  {/* Caption box — conference name */}
                  <div style={{
                    position: "absolute",
                    top: isPortrait ? 16 : 20,
                    right: isPortrait ? 16 : 24,
                    background: theme.colors.accent,
                    padding: "6px 16px",
                    transform: "rotate(-2deg)",
                    zIndex: 10,
                    opacity: ease(frame, 10, 8, 0, 1),
                    boxShadow: "3px 3px 0 rgba(0,0,0,0.3)",
                  }}>
                    <span style={{
                      fontFamily: "'Bangers', cursive",
                      fontSize: isPortrait ? 16 : 22,
                      color: "#0a0a0f",
                      letterSpacing: 3,
                    }}>
                      {conferenceName}
                    </span>
                  </div>
                </AbsoluteFill>
              );
            })()}

            {/* ── Stage B: DTW Logo fade up ── */}
            {(() => {
              const logoOp = ease(frame, LOGO_START, 12, 0, 1);
              const logoLift = frame > TITLE_START
                ? ease(frame, TITLE_START, 12, 0, isPortrait ? -80 : -60)
                : 0;
              const logoScale = frame > TITLE_START
                ? ease(frame, TITLE_START, 12, 1, 0.6)
                : 1;
              const logoFade = frame > TITLE_START
                ? ease(frame, TITLE_START, 12, 1, 0.5)
                : 1;

              return (
                <div style={{
                  position: "absolute",
                  top: "50%", left: "50%",
                  transform: `translate(-50%, -50%) translateY(${logoLift}px) scale(${logoScale})`,
                  opacity: logoOp * logoFade,
                  zIndex: 15,
                  textAlign: "center",
                }}>
                  {conferenceLogoUrl ? (
                    <Img
                      src={conferenceLogoUrl}
                      style={{
                        width: isPortrait ? 200 : 280,
                        height: "auto",
                        filter: "brightness(0) invert(1)",
                      }}
                    />
                  ) : (
                    <div style={{
                      fontFamily: "'Bebas Neue', sans-serif",
                      fontSize: isPortrait ? 28 : 36,
                      color: "#fff",
                      letterSpacing: 12,
                    }}>
                      {conferenceName}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* ── Stage C: Event title ── */}
            {(() => {
              const titleOp = ease(frame, TITLE_START, 10, 0, 1);
              const titleScale = interpolate(frame, [TITLE_START, TITLE_START + 10], [1.4, 1], {
                extrapolateLeft: "clamp", extrapolateRight: "clamp",
                easing: Easing.out(Easing.back(1.3)),
              });

              return (
                <div style={{
                  position: "absolute",
                  top: isPortrait ? "55%" : "52%",
                  left: "50%",
                  transform: `translate(-50%, -50%) scale(${titleScale})`,
                  opacity: titleOp,
                  zIndex: 20,
                  textAlign: "center",
                  width: "85%",
                }}>
                  <ChromaText
                    fontSize={isPortrait ? 52 : 72}
                    style={{ textAlign: "center" }}
                  >
                    {eventName}
                  </ChromaText>

                  {/* Accent bar */}
                  <div style={{
                    width: 80, height: 4,
                    background: `linear-gradient(90deg, ${theme.colors.accent}, #ff0066)`,
                    margin: "16px auto 0",
                    boxShadow: `0 0 12px ${theme.colors.accent}66`,
                    transform: `scaleX(${ease(frame, TITLE_START + 5, 15, 0, 1)})`,
                    transformOrigin: "center",
                  }} />
                </div>
              );
            })()}
          </AbsoluteFill>
        </Sequence>

        {/* ═══════════ BEAT 2: SPEAKER SHOWCASE ═══════════ */}
        {speakers.length > 0 && speakers.map((speaker, i) => {
          const sStart = BEAT2_START + i * SPEAKER_DURATION;
          const isEven = i % 2 === 1;

          return (
            <Sequence key={`speaker-${i}`} from={sStart} durationInFrames={SPEAKER_DURATION + 6}>
              <AbsoluteFill>

                {/* Holding slide full-bleed background */}
                {speaker.holdingSlideUrl && (() => {
                  const lf = frame - sStart;
                  const slideOp = interpolate(lf, [0, 6, SPEAKER_DURATION - 4, SPEAKER_DURATION], [0, 1, 1, 0], {
                    extrapolateLeft: "clamp", extrapolateRight: "clamp",
                  });
                  const slideScale = interpolate(lf, [0, SPEAKER_DURATION], [1.02, 1.08], {
                    extrapolateRight: "clamp",
                  });

                  return (
                    <AbsoluteFill style={{ opacity: slideOp }}>
                      <Img
                        src={speaker.holdingSlideUrl}
                        style={{
                          width: "100%", height: "100%",
                          objectFit: "cover",
                          transform: `scale(${slideScale})`,
                        }}
                      />
                    </AbsoluteFill>
                  );
                })()}

                {/* Fallback dark background if no holding slide */}
                {!speaker.holdingSlideUrl && (
                  <AbsoluteFill style={{
                    background: `radial-gradient(ellipse at ${isEven ? "40%" : "60%"} 45%, #1a2a4e, #0a0a1a)`,
                  }} />
                )}

                {/* Directional gradient overlay */}
                <AbsoluteFill style={{
                  background: isPortrait
                    ? `linear-gradient(to top, #0a0a1aee 0%, #0a0a1acc 35%, #0a0a1a55 60%, transparent 100%)`
                    : isEven
                      ? `linear-gradient(to left, #0a0a1aee 0%, #0a0a1acc 40%, #0a0a1a55 65%, transparent 100%)`
                      : `linear-gradient(to right, #0a0a1aee 0%, #0a0a1acc 40%, #0a0a1a55 65%, transparent 100%)`,
                }} />

                {/* Subtle halftone */}
                <div style={{
                  position: "absolute", inset: 0,
                  background: "radial-gradient(circle, rgba(255,255,255,0.03) 1px, transparent 1px)",
                  backgroundSize: "6px 6px",
                  zIndex: 2,
                }} />

                {/* Speaker info */}
                {(() => {
                  const lf = frame - sStart;
                  const contentOp = interpolate(lf, [0, 8, SPEAKER_DURATION - 4, SPEAKER_DURATION], [0, 1, 1, 0], {
                    extrapolateLeft: "clamp", extrapolateRight: "clamp",
                  });
                  const slideX = interpolate(lf, [0, 12], [isEven ? -60 : 60, 0], {
                    extrapolateLeft: "clamp", extrapolateRight: "clamp",
                    easing: Easing.out(Easing.exp),
                  });

                  const positioning: React.CSSProperties = isPortrait
                    ? { bottom: "8%", left: 28, right: 28 }
                    : isEven
                      ? { top: "50%", right: 48, transform: `translateY(-50%) translateX(${slideX}px)`, maxWidth: "55%" }
                      : { top: "50%", left: 48, transform: `translateY(-50%) translateX(${slideX}px)`, maxWidth: "55%" };

                  return (
                    <div style={{
                      position: "absolute",
                      ...positioning,
                      zIndex: 10,
                      opacity: contentOp,
                      ...(isPortrait ? { transform: `translateX(${slideX}px)` } : {}),
                    }}>
                      {/* Talk title — the headline */}
                      {speaker.talkTitle && (
                        <div style={{
                          fontFamily: "'Bangers', cursive",
                          fontSize: isPortrait ? 36 : 44,
                          color: "#fff",
                          letterSpacing: 3,
                          lineHeight: 1.05,
                          marginBottom: 18,
                          textShadow: "0 3px 20px rgba(0,0,0,0.8)",
                          textAlign: isEven && !isPortrait ? "right" : "left",
                        }}>
                          {speaker.talkTitle}
                        </div>
                      )}

                      {/* Accent bar */}
                      <div style={{
                        width: 60, height: 4,
                        background: theme.colors.accent,
                        marginBottom: 14,
                        boxShadow: `0 0 10px ${theme.colors.accent}44`,
                        ...(isEven && !isPortrait ? { marginLeft: "auto" } : {}),
                      }} />

                      {/* Speaker name */}
                      <div style={{
                        fontFamily: "'Bebas Neue', sans-serif",
                        fontSize: isPortrait ? 24 : 28,
                        color: "#fff",
                        letterSpacing: 3,
                        textAlign: isEven && !isPortrait ? "right" : "left",
                      }}>
                        {speaker.name}
                      </div>

                      {/* Role + Company */}
                      {(speaker.title || speaker.company) && (
                        <div style={{
                          fontFamily: "'Share Tech Mono', monospace",
                          fontSize: isPortrait ? 13 : 14,
                          color: theme.colors.accent,
                          letterSpacing: 1,
                          marginTop: 4,
                          textAlign: isEven && !isPortrait ? "right" : "left",
                        }}>
                          {[speaker.title, speaker.company].filter(Boolean).join(" \u2014 ")}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Speaker counter */}
                <div style={{
                  position: "absolute",
                  bottom: isPortrait ? "auto" : 24,
                  top: isPortrait ? 16 : "auto",
                  right: isPortrait ? 16 : 32,
                  fontFamily: "'Share Tech Mono', monospace",
                  fontSize: 12,
                  color: "rgba(255,255,255,0.2)",
                  letterSpacing: 3,
                  zIndex: 10,
                }}>
                  {String(i + 1).padStart(2, "0")} / {String(speakers.length).padStart(2, "0")}
                </div>

                {/* Bottom accent bar */}
                <div style={{
                  position: "absolute",
                  bottom: 0, left: 0, right: 0,
                  height: 3,
                  background: `linear-gradient(90deg, ${theme.colors.accent}, transparent)`,
                  zIndex: 10,
                }} />
              </AbsoluteFill>
            </Sequence>
          );
        })}

        {/* ═══════════ BEAT 3: PRESENTED BY ═══════════ */}
        {sponsors.length > 0 && (
          <Sequence from={BEAT3_START} durationInFrames={durationInFrames - BEAT3_START}>
            <AbsoluteFill style={{
              background: "#0a0a1a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}>
              {/* Subtle vignette */}
              <div style={{
                position: "absolute", inset: 0,
                background: "radial-gradient(ellipse at 50% 50%, transparent 40%, rgba(0,0,0,0.5) 100%)",
              }} />

              {(() => {
                const lf = frame - BEAT3_START;
                const textOp = ease(frame, BEAT3_START, 12, 0, 1);
                const logoOp = ease(frame, BEAT3_START + 8, 12, 0, 1);
                const brandOp = ease(frame, BEAT3_START + 16, 12, 0, 1);

                const topTierSponsors = sponsors.filter(
                  (s) => s.tier === "cohost" || s.tier === "title"
                );
                const otherSponsors = sponsors.filter(
                  (s) => s.tier !== "cohost" && s.tier !== "title"
                );

                return (
                  <div style={{
                    position: "relative",
                    zIndex: 10,
                    textAlign: "center",
                    width: "100%",
                    padding: isPortrait ? "0 28px" : "0 48px",
                  }}>
                    {/* "Presented by" */}
                    <div style={{
                      fontFamily: "'Share Tech Mono', monospace",
                      fontSize: 14,
                      color: "rgba(255,255,255,0.4)",
                      letterSpacing: 8,
                      textTransform: "uppercase",
                      marginBottom: 28,
                      opacity: textOp,
                    }}>
                      Presented By
                    </div>

                    {/* Title/cohost sponsors (large) */}
                    <div style={{
                      display: "flex",
                      justifyContent: "center",
                      gap: 32,
                      marginBottom: otherSponsors.length > 0 ? 24 : 32,
                      opacity: logoOp,
                      flexWrap: "wrap",
                    }}>
                      {(topTierSponsors.length > 0 ? topTierSponsors : sponsors.slice(0, 1)).map(
                        (sponsor, si) => (
                          <div key={si} style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}>
                            <Img
                              src={sponsor.logoUrl}
                              style={{
                                maxWidth: isPortrait ? 200 : 260,
                                maxHeight: 70,
                                objectFit: "contain",
                              }}
                            />
                          </div>
                        )
                      )}
                    </div>

                    {/* Other tier sponsors (smaller row) */}
                    {otherSponsors.length > 0 && (
                      <>
                        <div style={{
                          fontFamily: "'Share Tech Mono', monospace",
                          fontSize: 11,
                          color: "rgba(255,255,255,0.25)",
                          letterSpacing: 4,
                          marginBottom: 16,
                          opacity: logoOp,
                        }}>
                          In Partnership With
                        </div>
                        <div style={{
                          display: "flex",
                          justifyContent: "center",
                          gap: 24,
                          marginBottom: 32,
                          opacity: logoOp,
                          flexWrap: "wrap",
                        }}>
                          {otherSponsors.slice(0, 5).map((sponsor, si) => (
                            <Img
                              key={si}
                              src={sponsor.logoUrl}
                              style={{
                                maxWidth: isPortrait ? 80 : 100,
                                maxHeight: 36,
                                objectFit: "contain",
                                opacity: 0.7,
                              }}
                            />
                          ))}
                        </div>
                      </>
                    )}

                    {/* Divider */}
                    <div style={{
                      width: 40, height: 2,
                      background: "rgba(255,255,255,0.15)",
                      margin: "0 auto 20px",
                      opacity: brandOp,
                    }} />

                    {/* Conference brand */}
                    <div style={{
                      fontFamily: "'Bebas Neue', sans-serif",
                      fontSize: 16,
                      color: "rgba(255,255,255,0.3)",
                      letterSpacing: 6,
                      opacity: brandOp,
                    }}>
                      {conferenceName}
                    </div>
                  </div>
                );
              })()}

              {/* Bottom gradient bar */}
              <div style={{
                position: "absolute",
                bottom: 0, left: 0, right: 0,
                height: 3,
                background: "linear-gradient(90deg, #ff0066, #FFDC47, #00f0ff)",
              }} />
            </AbsoluteFill>
          </Sequence>
        )}

        {/* ═══════════ FALLBACK CLOSE (no sponsors) ═══════════ */}
        {sponsors.length === 0 && (
          <Sequence from={BEAT2_END} durationInFrames={durationInFrames - BEAT2_END}>
            <AbsoluteFill style={{
              background: "#0a0a1a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}>
              {(() => {
                const lf = frame - BEAT2_END;
                const op = ease(frame, BEAT2_END, 12, 0, 1);

                return (
                  <div style={{ textAlign: "center", opacity: op, zIndex: 10 }}>
                    <ChromaText fontSize={isPortrait ? 40 : 52}>
                      {eventName}
                    </ChromaText>
                    <div style={{
                      fontFamily: "'Share Tech Mono', monospace",
                      fontSize: 14,
                      color: theme.colors.accent,
                      letterSpacing: 4,
                      marginTop: 16,
                    }}>
                      {eventDate}
                    </div>
                    {eventVenue && (
                      <div style={{
                        fontFamily: "'Share Tech Mono', monospace",
                        fontSize: 13,
                        color: "rgba(255,255,255,0.5)",
                        letterSpacing: 2,
                        marginTop: 6,
                      }}>
                        {eventVenue}
                      </div>
                    )}
                    <div style={{
                      fontFamily: "'Bebas Neue', sans-serif",
                      fontSize: 16,
                      color: "rgba(255,255,255,0.3)",
                      letterSpacing: 6,
                      marginTop: 24,
                    }}>
                      {conferenceName}
                    </div>
                  </div>
                );
              })()}
              <div style={{
                position: "absolute", bottom: 0, left: 0, right: 0,
                height: 3,
                background: `linear-gradient(90deg, ${theme.colors.accent}, transparent)`,
              }} />
            </AbsoluteFill>
          </Sequence>
        )}

        {/* ═══════════ BOTTOM ACCENT BAR (persistent) ═══════════ */}
        {frame < BEAT2_END && (
          <div style={{
            position: "absolute",
            bottom: 0, left: 0, right: 0,
            height: 3,
            background: `linear-gradient(90deg, ${theme.colors.accent}, transparent)`,
            transform: `scaleX(${ease(frame, 3, 25, 0, 1)})`,
            transformOrigin: "left",
            zIndex: 40,
          }} />
        )}
      </div>
    </AbsoluteFill>
  );
};
