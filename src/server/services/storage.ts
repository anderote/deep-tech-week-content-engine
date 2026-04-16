import fs from "fs/promises";
import path from "path";

const ASSETS_DIR = path.resolve("assets");

export async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

export async function writeFile(
  relativePath: string,
  data: Buffer
): Promise<string> {
  const fullPath = path.join(ASSETS_DIR, relativePath);
  await ensureDir(path.dirname(fullPath));
  await fs.writeFile(fullPath, data);
  return fullPath;
}

export async function readFile(relativePath: string): Promise<Buffer> {
  return fs.readFile(path.join(ASSETS_DIR, relativePath));
}

export async function listFiles(prefix: string): Promise<string[]> {
  const dir = path.join(ASSETS_DIR, prefix);
  try {
    const entries = await fs.readdir(dir, { recursive: true });
    return entries
      .filter((e) => typeof e === "string")
      .map((e) => path.join(prefix, e));
  } catch {
    return [];
  }
}

export async function fileExists(relativePath: string): Promise<boolean> {
  try {
    await fs.access(path.join(ASSETS_DIR, relativePath));
    return true;
  } catch {
    return false;
  }
}

export function getAbsolutePath(relativePath: string): string {
  return path.join(ASSETS_DIR, relativePath);
}
