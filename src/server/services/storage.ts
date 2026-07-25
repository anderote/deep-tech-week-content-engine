import fs from "fs/promises";
import path from "path";

const ASSETS_DIR = path.resolve("assets");

export async function ensureDir(dir: string): Promise<void> {
  await fs.mkdir(dir, { recursive: true });
}

// Resolve a caller-supplied relative path against ASSETS_DIR and reject it
// if it escapes that directory (e.g. "../../.env"). Generated paths are
// persisted as plain strings in storyboard JSON and can arrive from
// untrusted client PUT requests, so every filesystem access derived from
// them must be confined to ASSETS_DIR.
function resolveWithinAssets(relativePath: string): string {
  const fullPath = path.resolve(ASSETS_DIR, relativePath);
  if (fullPath !== ASSETS_DIR && !fullPath.startsWith(ASSETS_DIR + path.sep)) {
    throw new Error(`Refusing to access path outside assets directory: ${relativePath}`);
  }
  return fullPath;
}

export async function writeFile(
  relativePath: string,
  data: Buffer
): Promise<string> {
  const fullPath = resolveWithinAssets(relativePath);
  await ensureDir(path.dirname(fullPath));
  await fs.writeFile(fullPath, data);
  return fullPath;
}

export async function readFile(relativePath: string): Promise<Buffer> {
  return fs.readFile(resolveWithinAssets(relativePath));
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
  return resolveWithinAssets(relativePath);
}
