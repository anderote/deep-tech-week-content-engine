import React, { useCallback, useEffect, useRef, useState } from "react";
import { Player } from "@remotion/player";
import { StoryboardVideo } from "../../remotion/compositions/StoryboardVideo.js";
import { computeSceneFrames, totalDurationInFrames } from "../../remotion/lib/storyboard-timing.js";
import {
  createEmptyScene,
  type Storyboard,
  type Scene,
  type GenerationJob,
  type SceneTransition,
} from "../../shared/storyboard-types.js";

const TRANSITIONS: SceneTransition[] = ["cut", "crossfade", "wipe", "zoom"];
const ASSET_BASE = ""; // same-origin via Vite proxy: /assets and /audio hit the API server

const inputStyle: React.CSSProperties = {
  background: "#16213e",
  color: "#e0e0e0",
  border: "1px solid #1a1a3e",
  borderRadius: 6,
  padding: "6px 10px",
  fontSize: 13,
};

const buttonStyle: React.CSSProperties = {
  background: "#FFDC47",
  color: "#0a0a1a",
  border: "none",
  borderRadius: 6,
  padding: "6px 12px",
  fontWeight: 600,
  fontSize: 13,
  cursor: "pointer",
};

const secondaryButtonStyle: React.CSSProperties = {
  ...buttonStyle,
  background: "#16213e",
  color: "#e0e0e0",
  border: "1px solid #1a1a3e",
  fontWeight: 400,
};

// -- API helpers ------------------------------------------------------------

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!res.ok) throw new Error((await res.json().catch(() => ({})) as any).error ?? res.statusText);
  return res.json();
}

// Sort scenes by their current `order` and reassign contiguous 0..n-1 order
// values. Called on every scene mutation so delete/add/move can never leave
// duplicate or gapped order values behind (which would make the up/down
// move-scene swap a no-op).
function renormalizeScenes(scenes: Scene[]): Scene[] {
  return [...scenes].sort((a, b) => a.order - b.order).map((s, i) => ({ ...s, order: i }));
}

// -- Page -------------------------------------------------------------------

export const Storyboards: React.FC = () => {
  const [storyboards, setStoryboards] = useState<Storyboard[]>([]);
  const [selected, setSelected] = useState<Storyboard | null>(null);
  const [audioFiles, setAudioFiles] = useState<string[]>([]);
  const [jobs, setJobs] = useState<GenerationJob[]>([]);
  const [newName, setNewName] = useState("");
  const [format, setFormat] = useState<"landscape" | "portrait" | "square">("landscape");
  const [renderStatus, setRenderStatus] = useState<string | null>(null);
  const [rendering, setRendering] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const jobsRef = useRef<GenerationJob[]>(jobs);
  const selectedRef = useRef<Storyboard | null>(selected);

  const refresh = useCallback(async () => {
    setStoryboards(await api<Storyboard[]>("/api/storyboards"));
    setAudioFiles(await api<string[]>("/api/storyboards/meta/audio-files"));
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Keep refs in sync so the polling interval below (created once) can always
  // read the latest jobs/selected without needing to be recreated.
  useEffect(() => {
    jobsRef.current = jobs;
  }, [jobs]);

  useEffect(() => {
    selectedRef.current = selected;
  }, [selected]);

  // Poll generation jobs while any are active; refresh the selected storyboard
  // when a job completes so generated thumbnails appear. The interval is
  // created once (empty dep array) so it isn't torn down/recreated on every
  // keystroke that updates `selected`; it reads the latest state via refs.
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const js = await api<GenerationJob[]>("/api/storyboards/meta/generation-jobs");
        const hadActive = jobsRef.current.some((j) => j.status === "queued" || j.status === "running");
        const hasActive = js.some((j) => j.status === "queued" || j.status === "running");
        setJobs(js);
        // Clear a previously-surfaced poll failure now that polling is healthy again.
        setStatusMessage((prev) => (prev?.startsWith("Poll failed") ? null : prev));
        const current = selectedRef.current;
        if (hadActive && !hasActive && current) {
          const fresh = await api<Storyboard>(`/api/storyboards/${current.id}`);
          // Merge only the server-owned generated-path fields into the live
          // `selected` state, rather than replacing it wholesale — a
          // wholesale replace would discard any in-flight, not-yet-saved
          // edits the user made while the job was running.
          setSelected((prev) => {
            if (!prev || prev.id !== fresh.id) return prev;
            const freshById = new Map(fresh.scenes.map((s) => [s.id, s]));
            return {
              ...prev,
              scenes: prev.scenes.map((s) => {
                const f = freshById.get(s.id);
                if (!f) return s;
                return { ...s, generatedImagePath: f.generatedImagePath, generatedVideoPath: f.generatedVideoPath };
              }),
            };
          });
        }
      } catch (err) {
        // Suppress repeated spam: only update the message if it isn't
        // already showing the same class of failure.
        setStatusMessage((prev) => (prev?.startsWith("Poll failed") ? prev : `Poll failed: ${err}`));
      }
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  // Debounced autosave of the selected storyboard. Renormalizes scene order
  // on every call so delete/add/move can never leave duplicate or gapped
  // `order` values behind.
  const update = (sb: Storyboard) => {
    const normalized: Storyboard = { ...sb, scenes: renormalizeScenes(sb.scenes) };
    setSelected(normalized);
    setStoryboards((all) => all.map((s) => (s.id === normalized.id ? normalized : s)));
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api(`/api/storyboards/${normalized.id}`, { method: "PUT", body: JSON.stringify(normalized) })
        .then(() => setStatusMessage((prev) => (prev?.startsWith("Save failed") ? null : prev)))
        .catch((err) => setStatusMessage(`Save failed: ${err}`));
    }, 600);
  };

  const updateScene = (sceneId: string, patch: Partial<Scene>) => {
    if (!selected) return;
    update({
      ...selected,
      scenes: selected.scenes.map((s) => (s.id === sceneId ? { ...s, ...patch } : s)),
    });
  };

  const jobFor = (sceneId: string, kind: "image" | "video") =>
    jobs.find(
      (j) =>
        j.sceneId === sceneId &&
        j.kind === kind &&
        (j.status === "queued" || j.status === "running")
    );

  const latestJobFor = (sceneId: string, kind: "image" | "video") => {
    const matches = jobs.filter((j) => j.sceneId === sceneId && j.kind === kind);
    if (matches.length === 0) return undefined;
    return matches.reduce((a, b) => (a.createdAt > b.createdAt ? a : b));
  };

  const handleCreate = async () => {
    const name = newName.trim();
    if (!name) return;
    const sb = await api<Storyboard>("/api/storyboards", {
      method: "POST",
      body: JSON.stringify({ name }),
    });
    setNewName("");
    setStoryboards((all) => [...all, sb]);
    setSelected(sb);
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this storyboard?")) return;
    await api(`/api/storyboards/${id}`, { method: "DELETE" });
    setStoryboards((all) => all.filter((s) => s.id !== id));
    if (selected?.id === id) setSelected(null);
  };

  const moveScene = (sceneId: string, direction: -1 | 1) => {
    if (!selected) return;
    const ordered = [...selected.scenes].sort((a, b) => a.order - b.order);
    const idx = ordered.findIndex((s) => s.id === sceneId);
    const neighborIdx = idx + direction;
    if (idx === -1 || neighborIdx < 0 || neighborIdx >= ordered.length) return;
    const scene = ordered[idx];
    const neighbor = ordered[neighborIdx];
    const sceneOrder = scene.order;
    update({
      ...selected,
      scenes: selected.scenes.map((s) => {
        if (s.id === scene.id) return { ...s, order: neighbor.order };
        if (s.id === neighbor.id) return { ...s, order: sceneOrder };
        return s;
      }),
    });
  };

  const deleteScene = (sceneId: string) => {
    if (!selected) return;
    update({ ...selected, scenes: selected.scenes.filter((s) => s.id !== sceneId) });
  };

  const addScene = () => {
    if (!selected) return;
    update({ ...selected, scenes: [...selected.scenes, createEmptyScene(selected.scenes.length)] });
  };

  const generateImage = async (sceneId: string) => {
    if (!selected) return;
    try {
      await api(`/api/storyboards/${selected.id}/scenes/${sceneId}/generate-image`, { method: "POST" });
      setJobs(await api<GenerationJob[]>("/api/storyboards/meta/generation-jobs"));
    } catch (err) {
      setRenderStatus(`Generate image failed: ${err}`);
    }
  };

  const generateVideo = async (sceneId: string) => {
    if (!selected) return;
    try {
      await api(`/api/storyboards/${selected.id}/scenes/${sceneId}/generate-video`, { method: "POST" });
      setJobs(await api<GenerationJob[]>("/api/storyboards/meta/generation-jobs"));
    } catch (err) {
      setRenderStatus(`Generate video failed: ${err}`);
    }
  };

  const generateAll = async () => {
    if (!selected) return;
    try {
      await api(`/api/storyboards/${selected.id}/generate-all`, { method: "POST" });
      setJobs(await api<GenerationJob[]>("/api/storyboards/meta/generation-jobs"));
    } catch (err) {
      setRenderStatus(`Generate all failed: ${err}`);
    }
  };

  const addCueAtPlayhead = () => {
    if (!selected || !audioRef.current) return;
    const timestampMs = Math.round(audioRef.current.currentTime * 1000);
    const cues = [...selected.audioCues, { timestampMs, label: "beat" }].sort(
      (a, b) => a.timestampMs - b.timestampMs
    );
    update({ ...selected, audioCues: cues });
  };

  const updateCue = (index: number, patch: Partial<{ timestampMs: number; label: string }>) => {
    if (!selected) return;
    const cues = selected.audioCues.map((c, i) => (i === index ? { ...c, ...patch } : c));
    update({ ...selected, audioCues: cues });
  };

  const deleteCue = (index: number) => {
    if (!selected) return;
    update({ ...selected, audioCues: selected.audioCues.filter((_, i) => i !== index) });
  };

  const handleRender = async () => {
    if (!selected) return;
    setRendering(true);
    setRenderStatus("Submitting render job...");
    try {
      const compositionId = `storyboard-${format}`;
      const job = await api<{ id: string }>("/api/jobs", {
        method: "POST",
        body: JSON.stringify({
          compositionId,
          props: { storyboard: selected, assetBaseUrl: "http://localhost:4001" },
          format,
        }),
      });
      setRenderStatus(`Job ${job.id} queued. Check Outputs page for results.`);
    } catch (err) {
      setRenderStatus(`Render failed: ${err}`);
    } finally {
      setRendering(false);
    }
  };

  const orderedScenes = selected ? [...selected.scenes].sort((a, b) => a.order - b.order) : [];
  const durationInFrames = selected
    ? Math.max(1, totalDurationInFrames(computeSceneFrames(selected.scenes, selected.audioCues, 30)))
    : 1;

  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>Storyboards</h2>
      <div style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
        {/* 1. Storyboard list sidebar */}
        <div style={{ width: 220, flexShrink: 0 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="New storyboard"
              style={{ ...inputStyle, flex: 1 }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCreate();
              }}
            />
            <button style={buttonStyle} onClick={handleCreate} disabled={!newName.trim()}>
              +
            </button>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            {storyboards.map((sb) => (
              <div
                key={sb.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  background: selected?.id === sb.id ? "#16213e" : "transparent",
                  borderRadius: 6,
                  padding: "4px 6px",
                }}
              >
                <button
                  onClick={() => setSelected(sb)}
                  style={{
                    ...secondaryButtonStyle,
                    flex: 1,
                    textAlign: "left",
                    border: "none",
                    background: "transparent",
                    color: selected?.id === sb.id ? "#FFDC47" : "#e0e0e0",
                    fontWeight: selected?.id === sb.id ? 600 : 400,
                  }}
                >
                  {sb.name}
                </button>
                <button
                  onClick={() => handleDelete(sb.id)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#f87171",
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                  title="Delete storyboard"
                >
                  ✕
                </button>
              </div>
            ))}
            {storyboards.length === 0 && (
              <p style={{ color: "#666", fontSize: 13 }}>No storyboards yet.</p>
            )}
          </div>
        </div>

        {/* 2 & 3. Editor + preview */}
        {selected ? (
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* Storyboard name + status */}
            <div style={{ marginBottom: 16, display: "flex", alignItems: "center", gap: 12 }}>
              <input
                value={selected.name}
                onChange={(e) => update({ ...selected, name: e.target.value })}
                placeholder="Storyboard name"
                style={{ ...inputStyle, fontSize: 18, fontWeight: 600, flex: 1, maxWidth: 420 }}
              />
              {statusMessage && (
                <span
                  style={{
                    fontSize: 13,
                    color: statusMessage.startsWith("Save failed") || statusMessage.startsWith("Poll failed")
                      ? "#f87171"
                      : "#888",
                  }}
                >
                  {statusMessage}
                </span>
              )}
            </div>
            {/* Scene strip */}
            <div style={{ marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: 16 }}>Scenes</h3>
              <div style={{ display: "flex", gap: 8 }}>
                <button style={secondaryButtonStyle} onClick={addScene}>
                  Add scene
                </button>
                <button style={buttonStyle} onClick={generateAll}>
                  Generate all images
                </button>
              </div>
            </div>
            <div style={{ display: "flex", gap: 12, overflowX: "auto", paddingBottom: 12, marginBottom: 24 }}>
              {orderedScenes.map((scene, i) => {
                const imageJob = jobFor(scene.id, "image");
                const latestImageJob = latestJobFor(scene.id, "image");
                const videoJob = jobFor(scene.id, "video");
                const latestVideoJob = latestJobFor(scene.id, "video");
                return (
                  <div
                    key={scene.id}
                    style={{
                      background: "#16213e",
                      border: "1px solid #1a1a3e",
                      borderRadius: 8,
                      padding: 12,
                      width: 220,
                      flexShrink: 0,
                      display: "flex",
                      flexDirection: "column",
                      gap: 6,
                    }}
                  >
                    {scene.generatedImagePath ? (
                      <img
                        src={`/assets/${scene.generatedImagePath}`}
                        style={{ width: "100%", height: 110, objectFit: "cover", borderRadius: 4 }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "100%",
                          height: 110,
                          background: "#0a0a1a",
                          borderRadius: 4,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#444",
                          fontSize: 12,
                        }}
                      >
                        No image
                      </div>
                    )}
                    <textarea
                      value={scene.description}
                      onChange={(e) => updateScene(scene.id, { description: e.target.value })}
                      placeholder="Description"
                      rows={2}
                      style={{ ...inputStyle, resize: "vertical" }}
                    />
                    <input
                      value={scene.style}
                      onChange={(e) => updateScene(scene.id, { style: e.target.value })}
                      placeholder="Style"
                      style={inputStyle}
                    />
                    <div style={{ display: "flex", gap: 6 }}>
                      <input
                        type="number"
                        value={scene.durationMs}
                        onChange={(e) => updateScene(scene.id, { durationMs: Number(e.target.value) })}
                        style={{ ...inputStyle, width: 80 }}
                      />
                      <select
                        value={scene.transition}
                        onChange={(e) => updateScene(scene.id, { transition: e.target.value as SceneTransition })}
                        style={{ ...inputStyle, flex: 1 }}
                      >
                        {TRANSITIONS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label style={{ fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}>
                      <input
                        type="checkbox"
                        checked={scene.useVideo}
                        onChange={(e) => updateScene(scene.id, { useVideo: e.target.checked })}
                      />
                      Use video
                    </label>
                    <div style={{ display: "flex", gap: 4 }}>
                      <button
                        style={{ ...secondaryButtonStyle, flex: 1 }}
                        disabled={i === 0}
                        onClick={() => moveScene(scene.id, -1)}
                      >
                        ↑
                      </button>
                      <button
                        style={{ ...secondaryButtonStyle, flex: 1 }}
                        disabled={i === orderedScenes.length - 1}
                        onClick={() => moveScene(scene.id, 1)}
                      >
                        ↓
                      </button>
                      <button
                        style={{ ...secondaryButtonStyle, flex: 1, color: "#f87171" }}
                        onClick={() => deleteScene(scene.id)}
                      >
                        Delete
                      </button>
                    </div>
                    <button
                      style={{ ...secondaryButtonStyle, opacity: imageJob ? 0.6 : 1 }}
                      disabled={!!imageJob}
                      onClick={() => generateImage(scene.id)}
                    >
                      {imageJob ? "Generating..." : "Generate image"}
                    </button>
                    {latestImageJob?.status === "failed" && (
                      <div style={{ color: "#f87171", fontSize: 11 }}>{latestImageJob.error}</div>
                    )}
                    {scene.useVideo && (
                      <button
                        style={{ ...secondaryButtonStyle, opacity: videoJob || !scene.generatedImagePath ? 0.6 : 1 }}
                        disabled={!!videoJob || !scene.generatedImagePath}
                        onClick={() => generateVideo(scene.id)}
                      >
                        {videoJob ? "Generating..." : "Generate video"}
                      </button>
                    )}
                    {latestVideoJob?.status === "failed" && (
                      <div style={{ color: "#f87171", fontSize: 11 }}>{latestVideoJob.error}</div>
                    )}
                  </div>
                );
              })}
              {orderedScenes.length === 0 && (
                <p style={{ color: "#666", fontSize: 13 }}>No scenes yet. Click "Add scene" to start.</p>
              )}
            </div>

            {/* Audio panel */}
            <div style={{ marginBottom: 24 }}>
              <h3 style={{ fontSize: 16, marginBottom: 8 }}>Audio</h3>
              <div style={{ display: "flex", gap: 12, alignItems: "center", marginBottom: 8, flexWrap: "wrap" }}>
                <select
                  value={selected.audioTrackPath}
                  onChange={(e) => update({ ...selected, audioTrackPath: e.target.value })}
                  style={inputStyle}
                >
                  <option value="">No audio</option>
                  {audioFiles.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>
                {selected.audioTrackPath && (
                  <audio ref={audioRef} controls src={`/audio/${selected.audioTrackPath}`} />
                )}
                <button style={secondaryButtonStyle} onClick={addCueAtPlayhead} disabled={!selected.audioTrackPath}>
                  Add cue at playhead
                </button>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {selected.audioCues.map((cue, i) => (
                  <div key={i} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <span style={{ fontSize: 12, color: "#888", width: 80 }}>
                      {(cue.timestampMs / 1000).toFixed(2)}s
                    </span>
                    <input
                      value={cue.label}
                      onChange={(e) => updateCue(i, { label: e.target.value })}
                      style={{ ...inputStyle, flex: 1 }}
                    />
                    <button
                      onClick={() => deleteCue(i)}
                      style={{ background: "transparent", border: "none", color: "#f87171", cursor: "pointer" }}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {selected.audioCues.length === 0 && (
                  <p style={{ color: "#666", fontSize: 13 }}>No cues yet.</p>
                )}
              </div>
            </div>

            {/* Preview + render */}
            <div>
              <h3 style={{ fontSize: 16, marginBottom: 8 }}>Preview</h3>
              <div style={{ background: "#000", borderRadius: 8, padding: 16, marginBottom: 12 }}>
                <Player
                  component={StoryboardVideo}
                  inputProps={{ storyboard: selected, assetBaseUrl: ASSET_BASE }}
                  durationInFrames={durationInFrames}
                  fps={30}
                  compositionWidth={1920}
                  compositionHeight={1080}
                  style={{ width: "100%" }}
                  controls
                />
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as "landscape" | "portrait" | "square")}
                  style={inputStyle}
                >
                  <option value="landscape">Landscape (1920x1080)</option>
                  <option value="portrait">Portrait (1080x1920)</option>
                  <option value="square">Square (1080x1080)</option>
                </select>
                <button
                  style={{ ...buttonStyle, opacity: rendering ? 0.6 : 1, cursor: rendering ? "not-allowed" : "pointer" }}
                  onClick={handleRender}
                  disabled={rendering}
                >
                  {rendering ? "Rendering..." : "Render"}
                </button>
                {renderStatus && <span style={{ fontSize: 13, color: "#888" }}>{renderStatus}</span>}
              </div>
            </div>
          </div>
        ) : (
          <p style={{ color: "#666" }}>Select or create a storyboard to begin.</p>
        )}
      </div>
    </div>
  );
};
