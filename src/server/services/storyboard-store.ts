import fs from "fs/promises";
import path from "path";
import type { Storyboard } from "../../shared/storyboard-types.js";

export function storyboardsDir(): string {
  return process.env.STORYBOARDS_DIR ?? path.resolve("storyboards");
}

export function audioDir(): string {
  return process.env.AUDIO_DIR ?? path.resolve("audio");
}

function fileFor(id: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new Error(`Invalid storyboard id: ${id}`);
  }
  return path.join(storyboardsDir(), `${id}.json`);
}

export async function listStoryboards(): Promise<Storyboard[]> {
  let files: string[];
  try {
    files = await fs.readdir(storyboardsDir());
  } catch {
    return [];
  }
  const out: Storyboard[] = [];
  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    try {
      out.push(JSON.parse(await fs.readFile(path.join(storyboardsDir(), f), "utf8")));
    } catch (err) {
      console.warn(`Skipping unreadable storyboard file ${f}:`, err);
    }
  }
  return out;
}

export async function getStoryboard(id: string): Promise<Storyboard | null> {
  try {
    return JSON.parse(await fs.readFile(fileFor(id), "utf8"));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw err;
  }
}

export async function saveStoryboard(sb: Storyboard): Promise<void> {
  await fs.mkdir(storyboardsDir(), { recursive: true });
  await fs.writeFile(fileFor(sb.id), JSON.stringify(sb, null, 2));
}

export async function deleteStoryboard(id: string): Promise<boolean> {
  try {
    await fs.unlink(fileFor(id));
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw err;
  }
}

const AUDIO_EXTENSIONS = new Set([".mp3", ".wav", ".m4a", ".aac", ".ogg"]);

export async function listAudioFiles(): Promise<string[]> {
  try {
    const files = await fs.readdir(audioDir());
    return files.filter((f) => AUDIO_EXTENSIONS.has(path.extname(f).toLowerCase())).sort();
  } catch {
    return [];
  }
}
