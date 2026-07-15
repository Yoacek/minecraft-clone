import { describe, expect, it } from "vitest";
import { activeCaveCarvers, sampleCaveBiome, sampleCaveRock, type RuntimeCaveBiome } from "./caves";

const biome: RuntimeCaveBiome = {
  id: "test:caves", minY: 0, maxY: 80, selectionScale: 0.01, rockPalette: [8, 9, 10, 11, 12, 13], rockScale: 0.08, rockThreshold: 0.12,
  carvers: [
    { kind: "spaghetti", minY: 4, maxY: 70, frequency: 0.04, threshold: 0.28 },
    { kind: "open", minY: 4, maxY: 50, frequency: 0.02, threshold: 0.28 },
    { kind: "classic", minY: 4, maxY: 70, frequency: 0.06, threshold: 0.1 },
  ],
};

describe("volumetric cave generation", () => {
  it("produces all three registered cave shapes", () => {
    const kinds = new Set<string>();
    for (let z = -48; z <= 48; z += 4) for (let y = 4; y <= 68; y += 4) for (let x = -48; x <= 48; x += 4) for (const kind of activeCaveCarvers(12345, x, y, z, biome)) kinds.add(kind);
    expect(kinds).toEqual(new Set(["spaghetti", "open", "classic"]));
  });
  it("selects future cave biomes in three dimensions and respects vertical ranges", () => {
    const upper = { ...biome, id: "test:upper", minY: 40, maxY: 80 }; const lower = { ...biome, id: "test:lower", minY: 0, maxY: 39 };
    expect(sampleCaveBiome(1, 5, 12, 9, [upper, lower])?.id).toBe("test:lower"); expect(sampleCaveBiome(1, 5, 60, 9, [upper, lower])?.id).toBe("test:upper");
  });
  it("distributes every configured rock through deterministic 3D fields", () => {
    const found = new Set<number>();
    for (let z = -96; z <= 96; z += 3) for (let y = 3; y <= 66; y += 3) for (let x = -96; x <= 96; x += 3) { const rock = sampleCaveRock(9876, x, y, z, biome); if (rock !== undefined) found.add(rock); }
    expect(found).toEqual(new Set(biome.rockPalette));
  });
});
