import { describe, expect, it } from "vitest";
import type { SaveGameV1 } from "./saveData";

describe("save coordinates", () => {
  it("serializes signed section coordinates outside v1 generation bounds", () => { const save: SaveGameV1 = { version: 1, generationVersion: 1, seed: "test", player: { position: { x: 0, y: 64, z: 0 }, yaw: 0, pitch: 0 }, inventory: [], edits: [{ section: { x: -2, y: -4, z: 8 }, changes: [{ index: 4095, id: "core:stone" }] }, { section: { x: 1, y: 42, z: 1 }, changes: [] }] }; expect(JSON.parse(JSON.stringify(save))).toEqual(save); });
});
