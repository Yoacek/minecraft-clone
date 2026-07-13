import { readFileSync } from "node:fs";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sourceRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const filesUnder = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? filesUnder(join(directory, entry.name)) : extname(entry.name) === ".ts" ? [join(directory, entry.name)] : []);

describe("architecture boundaries", () => {
  it("keeps Babylon out of shared, content, world and gameplay", () => {
    const violations = ["shared", "content", "world", "gameplay"].flatMap((layer) => filesUnder(join(sourceRoot, layer))).filter((file) => readFileSync(file, "utf8").includes("@babylonjs"));
    expect(violations).toEqual([]);
  });
});
