import { describe, expect, it } from "vitest";
import { blockToSection, indexToLocal, sectionIndex } from "./coordinates";

describe("section coordinates", () => {
  it.each([
    [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }],
    [{ x: 16, y: 127, z: -1 }, { x: 1, y: 7, z: -1 }, { x: 0, y: 15, z: 15 }],
    [{ x: -17, y: -1, z: -16 }, { x: -2, y: -1, z: -1 }, { x: 15, y: 15, z: 0 }],
  ])("maps %o", (position, section, local) => expect(blockToSection(position)).toEqual({ section, local }));
  it("round trips every local index", () => { for (let index = 0; index < 4096; index++) { const local = indexToLocal(index); expect(sectionIndex(local.x, local.y, local.z)).toBe(index); } });
});
