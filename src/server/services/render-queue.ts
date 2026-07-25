import path from "path";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import { ensureDir } from "./storage.js";
import type { RenderJob } from "../../shared/api-types.js";
import type { OutputFormat, EventIntroProps } from "../../remotion/lib/types.js";
import { FORMAT_DIMENSIONS, DEFAULT_FPS } from "../../remotion/lib/types.js";
import { webpackOverride } from "../../remotion/webpack-override.js";

let bundleLocation: string | null = null;
const jobs: Map<string, RenderJob> = new Map();
let processing = false;

async function getBundleLocation(): Promise<string> {
  if (bundleLocation) return bundleLocation;

  console.log("Bundling Remotion project...");
  bundleLocation = await bundle({
    entryPoint: path.resolve("src/remotion/index.ts"),
    webpackOverride,
    onProgress: (progress) => {
      if (progress % 25 === 0) console.log(`Bundle progress: ${progress}%`);
    },
  });
  console.log("Bundle complete:", bundleLocation);
  return bundleLocation;
}

function generateJobId(): string {
  return `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createRenderJob(
  compositionId: string,
  props: Record<string, unknown>,
  format: OutputFormat
): RenderJob {
  const job: RenderJob = {
    id: generateJobId(),
    compositionId,
    props,
    format,
    status: "queued",
    progress: 0,
    outputPath: null,
    error: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
  jobs.set(job.id, job);
  processQueue();
  return job;
}

export function getJob(jobId: string): RenderJob | undefined {
  return jobs.get(jobId);
}

export function listJobs(): RenderJob[] {
  return Array.from(jobs.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

async function processQueue(): Promise<void> {
  if (processing) return;
  processing = true;

  try {
    while (true) {
      const nextJob = Array.from(jobs.values()).find(
        (j) => j.status === "queued"
      );
      if (!nextJob) break;

      nextJob.status = "rendering";
      try {
        await renderJob(nextJob);
        nextJob.status = "complete";
        nextJob.completedAt = new Date().toISOString();
      } catch (err) {
        nextJob.status = "failed";
        nextJob.error = err instanceof Error ? err.message : String(err);
        nextJob.completedAt = new Date().toISOString();
      }
    }
  } finally {
    processing = false;
  }
}

async function renderJob(job: RenderJob): Promise<void> {
  const serveUrl = await getBundleLocation();
  const dims = FORMAT_DIMENSIONS[job.format];

  const composition = await selectComposition({
    serveUrl,
    id: job.compositionId,
    inputProps: job.props,
  });

  const outputDir = path.resolve("assets/output");
  await ensureDir(outputDir);

  const outputPath = path.join(
    outputDir,
    `${job.compositionId}-${job.format}-${Date.now()}.mp4`
  );

  await renderMedia({
    composition,
    serveUrl,
    codec: "h264",
    outputLocation: outputPath,
    inputProps: job.props,
    onProgress: ({ progress }) => {
      job.progress = Math.round(progress * 100);
    },
  });

  job.outputPath = outputPath;
}

export function invalidateBundle(): void {
  bundleLocation = null;
}
