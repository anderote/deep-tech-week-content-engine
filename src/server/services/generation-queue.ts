import path from "path";
import { FalGenerator } from "../../pipeline/generators/fal.js";
import { writeFile, getAbsolutePath } from "./storage.js";
import { getStoryboard, saveStoryboard } from "./storyboard-store.js";
import type { GenerationJob, Scene, Storyboard } from "../../shared/storyboard-types.js";

const jobs: Map<string, GenerationJob> = new Map();
let processing = false;
const generator = new FalGenerator();

function buildPrompt(storyboard: Storyboard, scene: Scene): string {
  const theme = storyboard.themeConfig;
  const parts = [
    scene.description,
    scene.style,
    theme.posterStyle.name && `${theme.posterStyle.name} style`,
    theme.posterStyle.mood,
    theme.posterStyle.referenceArtists.length > 0 &&
      `in the style of ${theme.posterStyle.referenceArtists.join(", ")}`,
  ];
  return parts.filter(Boolean).join(", ");
}

export function enqueueGeneration(
  storyboardId: string,
  sceneId: string,
  kind: "image" | "video"
): GenerationJob {
  const job: GenerationJob = {
    id: `gen_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    storyboardId,
    sceneId,
    kind,
    status: "queued",
    resultPath: null,
    error: null,
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
  jobs.set(job.id, job);
  processQueue();
  return job;
}

export function listGenerationJobs(): GenerationJob[] {
  return Array.from(jobs.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

async function processQueue(): Promise<void> {
  if (processing) return;
  processing = true;
  try {
    while (true) {
      const next = Array.from(jobs.values()).find((j) => j.status === "queued");
      if (!next) break;
      next.status = "running";
      try {
        next.resultPath = await runJob(next);
        next.status = "complete";
      } catch (err) {
        next.status = "failed";
        next.error = err instanceof Error ? err.message : String(err);
      }
      next.completedAt = new Date().toISOString();
    }
  } finally {
    processing = false;
  }
}

async function runJob(job: GenerationJob): Promise<string> {
  const storyboard = await getStoryboard(job.storyboardId);
  if (!storyboard) throw new Error(`Storyboard ${job.storyboardId} not found`);
  const scene = storyboard.scenes.find((s) => s.id === job.sceneId);
  if (!scene) throw new Error(`Scene ${job.sceneId} not found`);

  const prompt = buildPrompt(storyboard, scene);
  const stamp = Date.now();

  if (job.kind === "image") {
    const buffer = await generator.generateImage({ prompt, width: 1920, height: 1080 });
    const relPath = path.join("generated", "images", `${storyboard.id}-${scene.id}-${stamp}.png`);
    await writeFile(relPath, buffer);
    scene.generatedImagePath = relPath;
  } else {
    if (!scene.generatedImagePath) {
      throw new Error("Generate an image for this scene first — video uses it as the reference frame");
    }
    const buffer = await generator.generateVideo({
      prompt,
      referenceImagePath: getAbsolutePath(scene.generatedImagePath),
      durationSeconds: Math.min(5, Math.max(3, Math.round(scene.durationMs / 1000))),
    });
    const relPath = path.join("generated", "video", `${storyboard.id}-${scene.id}-${stamp}.mp4`);
    await writeFile(relPath, buffer);
    scene.generatedVideoPath = relPath;
  }

  // Re-read before writing back to avoid clobbering edits made while generating.
  const fresh = await getStoryboard(job.storyboardId);
  if (fresh) {
    const freshScene = fresh.scenes.find((s) => s.id === job.sceneId);
    if (freshScene) {
      if (job.kind === "image") freshScene.generatedImagePath = scene.generatedImagePath;
      else freshScene.generatedVideoPath = scene.generatedVideoPath;
      await saveStoryboard(fresh);
    }
  }
  return job.kind === "image" ? scene.generatedImagePath! : scene.generatedVideoPath!;
}
