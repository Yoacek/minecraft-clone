import { describe, expect, it } from "vitest";
import type { FaceName } from "../../content/types";
import { meshSection, type MeshingCatalog } from "./meshSection";
import { sectionIndex } from "../chunks/coordinates";

const tiles = Object.fromEntries(["top", "bottom", "north", "south", "east", "west"].map((face) => [face, 0])) as Record<FaceName, number>;
const catalog: MeshingCatalog = { tileUvs: [{ u0: 0, v0: 0, u1: 1, v1: 1 }], blocks: [{ opaque: false, layer: "transparent", model: "cube", tiles }, { opaque: true, layer: "opaque", model: "cube", tiles }, { opaque: false, layer: "cutout", model: "cross", tiles, crossTiles: { single: 0 } }, { opaque: false, layer: "cutout", model: "cube", tiles }] };

describe("section meshing", () => {
  it("emits six faces for an isolated block", () => { const blocks = new Uint16Array(4096); blocks[sectionIndex(1, 1, 1)] = 1; expect(meshSection({ x: 0, y: 0, z: 0 }, blocks, {}, catalog).opaque.indices).toHaveLength(36); });
  it("removes internal faces", () => { const blocks = new Uint16Array(4096); blocks[sectionIndex(1, 1, 1)] = 1; blocks[sectionIndex(2, 1, 1)] = 1; expect(meshSection({ x: 0, y: 0, z: 0 }, blocks, {}, catalog).opaque.indices).toHaveLength(60); });
  it("uses horizontal and vertical neighbor borders", () => { const blocks = new Uint16Array(4096); blocks[sectionIndex(15, 15, 2)] = 1; const east = new Uint16Array(256); east[15 * 16 + 2] = 1; const top = new Uint16Array(256); top[2 * 16 + 15] = 1; expect(meshSection({ x: 0, y: 0, z: 0 }, blocks, { east, top }, catalog).opaque.indices).toHaveLength(24); });
  it("winds every face for Babylon's left-handed front-face convention", () => {
    const blocks = new Uint16Array(4096); blocks[sectionIndex(1, 1, 1)] = 1; const geometry = meshSection({ x: 0, y: 0, z: 0 }, blocks, {}, catalog).opaque;
    for (let face = 0; face < 6; face++) {
      const vertex = face * 12; const ax = geometry.positions[vertex + 3]! - geometry.positions[vertex]!; const ay = geometry.positions[vertex + 4]! - geometry.positions[vertex + 1]!; const az = geometry.positions[vertex + 5]! - geometry.positions[vertex + 2]!;
      const bx = geometry.positions[vertex + 6]! - geometry.positions[vertex]!; const by = geometry.positions[vertex + 7]! - geometry.positions[vertex + 1]!; const bz = geometry.positions[vertex + 8]! - geometry.positions[vertex + 2]!;
      const cross = { x: ay * bz - az * by, y: az * bx - ax * bz, z: ax * by - ay * bx }; const normal = { x: geometry.normals[vertex]!, y: geometry.normals[vertex + 1]!, z: geometry.normals[vertex + 2]! };
      expect(cross.x * normal.x + cross.y * normal.y + cross.z * normal.z).toBeLessThan(0);
    }
  });
  it("emits crossed planes with grass-top lighting into cutout geometry", () => { const blocks = new Uint16Array(4096); blocks[sectionIndex(3, 4, 5)] = 2; const geometry = meshSection({ x: 0, y: 0, z: 0 }, blocks, {}, catalog); expect(geometry.cutout.indices).toHaveLength(12); expect(geometry.cutout.positions).toHaveLength(24); expect(geometry.cutout.normals.every((value, index) => value === (index % 3 === 1 ? 1 : 0))).toBe(true); expect(geometry.opaque.indices).toHaveLength(0); });
  it("keeps every face between adjacent cutout cubes", () => {
    const blocks = new Uint16Array(4096); blocks[sectionIndex(1, 1, 1)] = 3; blocks[sectionIndex(2, 1, 1)] = 3;
    expect(meshSection({ x: 0, y: 0, z: 0 }, blocks, {}, catalog).cutout.indices).toHaveLength(72);
  });
});
