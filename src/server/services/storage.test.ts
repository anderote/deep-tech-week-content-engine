import { describe, it, expect } from "vitest";
import path from "path";
import { getAbsolutePath } from "./storage.js";

const EXPECTED_ASSETS_DIR = path.resolve("assets");

describe("storage path containment", () => {
  it("resolves nested relative paths within assets", () => {
    const result = getAbsolutePath("generated/images/x.png");
    expect(result).toEqual(path.join(EXPECTED_ASSETS_DIR, "generated/images/x.png"));
    expect(result.startsWith(EXPECTED_ASSETS_DIR)).toBe(true);
  });

  it("rejects double parent-directory traversal escapes", () => {
    expect(() => getAbsolutePath("../../.env")).toThrow(
      /Refusing to access path outside assets directory/
    );
  });

  it("rejects single parent-directory escape to root", () => {
    expect(() => getAbsolutePath("..")).toThrow(
      /Refusing to access path outside assets directory/
    );
  });

  it("rejects single parent-directory escape attempts", () => {
    expect(() => getAbsolutePath("../outside")).toThrow(
      /Refusing to access path outside assets directory/
    );
  });

  it("allows normal nested relative paths", () => {
    const result = getAbsolutePath("images/nested/deep/file.png");
    expect(result).toEqual(
      path.join(EXPECTED_ASSETS_DIR, "images/nested/deep/file.png")
    );
    expect(result.startsWith(EXPECTED_ASSETS_DIR)).toBe(true);
  });

  it("allows single-level relative paths", () => {
    const result = getAbsolutePath("file.txt");
    expect(result).toEqual(path.join(EXPECTED_ASSETS_DIR, "file.txt"));
    expect(result.startsWith(EXPECTED_ASSETS_DIR)).toBe(true);
  });
});
