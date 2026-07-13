import { describe, expect, it } from "vitest";
import { raycastVoxels } from "./raycast";

describe("voxel raycast", () => {
  it("returns hit and adjacent cells", () => { const hit = raycastVoxels({ x: 0.5, y: 1.5, z: 0.5 }, { x: 1, y: 0, z: 0 }, (position) => position.x === 3 ? "core:stone" : "core:air"); expect(hit?.block).toEqual({ x: 3, y: 1, z: 0 }); expect(hit?.adjacent).toEqual({ x: 2, y: 1, z: 0 }); });
  it("respects reach", () => expect(raycastVoxels({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }, (position) => position.x === 8 ? "core:stone" : "core:air", 6)).toBeUndefined());
});
