import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "fs/promises";
import os from "os";
import path from "path";
import {
  listStoryboards,
  getStoryboard,
  saveStoryboard,
  deleteStoryboard,
} from "./storyboard-store.js";
import { createEmptyStoryboard } from "../../shared/storyboard-types.js";

let dir: string;

beforeEach(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), "sb-test-"));
  process.env.STORYBOARDS_DIR = dir;
});

afterEach(async () => {
  delete process.env.STORYBOARDS_DIR;
  await fs.rm(dir, { recursive: true, force: true });
});

describe("storyboard-store", () => {
  it("saves and reads back a storyboard", async () => {
    const sb = createEmptyStoryboard("Test", "conf1");
    await saveStoryboard(sb);
    const loaded = await getStoryboard(sb.id);
    expect(loaded).toEqual(sb);
  });

  it("returns null for a missing id", async () => {
    expect(await getStoryboard("nope")).toBeNull();
  });

  it("rejects path-traversal ids", async () => {
    await expect(getStoryboard("../evil")).rejects.toThrow();
  });

  it("lists storyboards", async () => {
    await saveStoryboard(createEmptyStoryboard("A", "c"));
    await saveStoryboard(createEmptyStoryboard("B", "c"));
    const all = await listStoryboards();
    expect(all.map((s) => s.name).sort()).toEqual(["A", "B"]);
  });

  it("deletes a storyboard", async () => {
    const sb = createEmptyStoryboard("Gone", "c");
    await saveStoryboard(sb);
    expect(await deleteStoryboard(sb.id)).toBe(true);
    expect(await getStoryboard(sb.id)).toBeNull();
    expect(await deleteStoryboard(sb.id)).toBe(false);
  });
});
