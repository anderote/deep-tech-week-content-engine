import React, { useEffect, useState } from "react";
import type { RenderJob } from "../../shared/api-types.js";

interface OutputFile {
  path: string;
  filename: string;
  url: string;
}

export const OutputLibrary: React.FC = () => {
  const [jobs, setJobs] = useState<RenderJob[]>([]);
  const [outputs, setOutputs] = useState<OutputFile[]>([]);

  const refresh = () => {
    fetch("/api/jobs")
      .then((r) => r.json())
      .then(setJobs)
      .catch(console.error);
    fetch("/api/outputs")
      .then((r) => r.json())
      .then(setOutputs)
      .catch(console.error);
  };

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 3000);
    return () => clearInterval(interval);
  }, []);

  const activeJobs = jobs.filter((j) => j.status === "queued" || j.status === "rendering");
  const completedJobs = jobs.filter((j) => j.status === "complete");
  const failedJobs = jobs.filter((j) => j.status === "failed");

  const statusColor = (status: string) => {
    switch (status) {
      case "queued": return "#888";
      case "rendering": return "#4cc9f0";
      case "complete": return "#4ade80";
      case "failed": return "#f87171";
      default: return "#888";
    }
  };

  return (
    <div>
      <h2 style={{ marginBottom: 16 }}>Output Library</h2>

      {/* Active jobs */}
      {activeJobs.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 16, marginBottom: 8 }}>Active Renders</h3>
          {activeJobs.map((job) => (
            <div
              key={job.id}
              style={{
                background: "#16213e",
                borderRadius: 8,
                padding: 16,
                marginBottom: 8,
                border: "1px solid #1a1a3e",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <span style={{ fontWeight: 600 }}>{job.compositionId}</span>
                  <span style={{ color: "#888", marginLeft: 8, fontSize: 12 }}>{job.format}</span>
                </div>
                <span style={{ color: statusColor(job.status), fontWeight: 600, fontSize: 14 }}>
                  {job.status === "rendering" ? `${job.progress}%` : job.status}
                </span>
              </div>
              {job.status === "rendering" && (
                <div style={{ marginTop: 8, height: 4, background: "#0a0a1a", borderRadius: 2, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${job.progress}%`, background: "#4cc9f0", transition: "width 0.3s" }} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Rendered outputs */}
      <h3 style={{ fontSize: 16, marginBottom: 8 }}>Rendered Videos</h3>
      {outputs.length === 0 && completedJobs.length === 0 ? (
        <p style={{ color: "#666" }}>No rendered videos yet. Use the Preview page to trigger a render.</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(350px, 1fr))", gap: 16 }}>
          {outputs.map((output) => (
            <div
              key={output.path}
              style={{ background: "#16213e", borderRadius: 8, overflow: "hidden", border: "1px solid #1a1a3e" }}
            >
              <video
                src={output.url}
                controls
                style={{ width: "100%", maxHeight: 250, objectFit: "contain", background: "#000" }}
              />
              <div style={{ padding: 12 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{output.filename}</div>
                <a
                  href={output.url}
                  download
                  style={{ fontSize: 12, color: "#4cc9f0", marginTop: 4, display: "inline-block" }}
                >
                  Download
                </a>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Failed jobs */}
      {failedJobs.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <h3 style={{ fontSize: 16, marginBottom: 8, color: "#f87171" }}>Failed Renders</h3>
          {failedJobs.map((job) => (
            <div
              key={job.id}
              style={{ background: "#1a0a0a", borderRadius: 8, padding: 12, marginBottom: 8, border: "1px solid #3a1a1a" }}
            >
              <div style={{ fontWeight: 600 }}>{job.compositionId} ({job.format})</div>
              <div style={{ fontSize: 12, color: "#f87171", marginTop: 4 }}>{job.error}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
