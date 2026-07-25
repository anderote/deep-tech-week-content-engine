import React from "react";
import {
  AbsoluteFill,
  Audio,
  OffthreadVideo,
  Sequence,
  interpolate,
  useCurrentFrame,
} from "remotion";
import { KenBurns } from "../components/KenBurns.js";
import { computeSceneFrames } from "../lib/storyboard-timing.js";
import type { SceneFrameRange } from "../lib/storyboard-timing.js";
import type { Storyboard, Scene, SceneTransition } from "../../shared/storyboard-types.js";

export interface StoryboardVideoProps {
  storyboard: Storyboard;
  assetBaseUrl: string;
}

const TRANSITION_FRAMES = 15;

const SceneTransitionWrapper: React.FC<{
  transition: SceneTransition;
  children: React.ReactNode;
}> = ({ transition, children }) => {
  const frame = useCurrentFrame(); // frame within this scene's Sequence
  const t = interpolate(frame, [0, TRANSITION_FRAMES], [0, 1], {
    extrapolateRight: "clamp",
  });

  let style: React.CSSProperties = {};
  if (transition === "crossfade") {
    style = { opacity: t };
  } else if (transition === "wipe") {
    style = { clipPath: `inset(0 ${(1 - t) * 100}% 0 0)` };
  } else if (transition === "zoom") {
    style = { opacity: t, transform: `scale(${1.3 - 0.3 * t})` };
  }
  return <AbsoluteFill style={style}>{children}</AbsoluteFill>;
};

const SceneContent: React.FC<{
  scene: Scene;
  durationInFrames: number;
  assetBaseUrl: string;
  background: string;
}> = ({ scene, durationInFrames, assetBaseUrl, background }) => {
  const assetUrl = (rel: string) => `${assetBaseUrl}/assets/${rel}`;

  if (scene.useVideo && scene.generatedVideoPath) {
    return (
      <OffthreadVideo
        src={assetUrl(scene.generatedVideoPath)}
        muted
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    );
  }
  if (scene.generatedImagePath) {
    return (
      <KenBurns src={assetUrl(scene.generatedImagePath)} durationInFrames={durationInFrames} />
    );
  }
  return (
    <AbsoluteFill
      style={{
        background,
        color: "#666",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "Inter, sans-serif",
        fontSize: 36,
        padding: 80,
        textAlign: "center",
      }}
    >
      {scene.description || "Empty scene"}
    </AbsoluteFill>
  );
};

export const StoryboardVideo: React.FC<StoryboardVideoProps> = ({
  storyboard,
  assetBaseUrl,
}) => {
  const ranges: SceneFrameRange[] = computeSceneFrames(
    storyboard.scenes,
    storyboard.audioCues,
    30
  );
  const ordered = [...storyboard.scenes].sort((a, b) => a.order - b.order);
  const background = storyboard.themeConfig.colors.background;

  return (
    <AbsoluteFill style={{ background }}>
      {ordered.map((scene, i) => {
        const range = ranges[i];
        if (!range) return null;
        // Non-cut transitions overlap the previous scene by TRANSITION_FRAMES.
        const overlap = scene.transition !== "cut" && i > 0 ? TRANSITION_FRAMES : 0;
        return (
          <Sequence
            key={scene.id}
            from={range.startFrame - overlap}
            durationInFrames={range.durationInFrames + overlap}
          >
            <SceneTransitionWrapper transition={i === 0 ? "cut" : scene.transition}>
              <SceneContent
                scene={scene}
                durationInFrames={range.durationInFrames + overlap}
                assetBaseUrl={assetBaseUrl}
                background={background}
              />
            </SceneTransitionWrapper>
          </Sequence>
        );
      })}
      {storyboard.audioTrackPath ? (
        <Audio src={`${assetBaseUrl}/audio/${storyboard.audioTrackPath}`} />
      ) : null}
    </AbsoluteFill>
  );
};
