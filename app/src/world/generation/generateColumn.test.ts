import { describe, expect, it } from "vitest";
import { generateColumn, type GenerationCatalog } from "./generateColumn";

const catalog: GenerationCatalog = {
  air: 0, bedrock: 4,
  biomes: [
    { id: "core:plains", baseHeight: 52, broadAmplitude: 6, detailAmplitude: 3, frequency: 0.008, surface: 1, subsurface: 2, subsurfaceDepth: 3, stone: 3, features: [] },
    { id: "core:stone_wasteland", baseHeight: 62, broadAmplitude: 14, detailAmplitude: 6, frequency: 0.014, surface: 3, subsurface: 3, subsurfaceDepth: 1, stone: 3, features: [] },
  ],
};
const hashSections = (sections: ReturnType<typeof generateColumn>): number => sections.reduce((hash, section) => section.blocks.reduce((value, block) => Math.imul(value ^ block, 16_777_619), hash ^ section.coord.y), 2_166_136_261) >>> 0;

describe("deterministic generation", () => {
  it("is stable for the same seed and coordinate", () => { const a = generateColumn("seed", { x: -3, z: 7 }, 0, 127, catalog); const b = generateColumn("seed", { x: -3, z: 7 }, 0, 127, catalog); expect(hashSections(a)).toBe(hashSections(b)); expect(a.map((section) => section.coord.y)).toEqual(b.map((section) => section.coord.y)); });
  it("changes with the seed", () => expect(hashSections(generateColumn("one", { x: 4, z: 4 }, 0, 127, catalog))).not.toBe(hashSections(generateColumn("two", { x: 4, z: 4 }, 0, 127, catalog))));
  it("generates only sections 0 through 7 with bedrock at y=0", () => { const sections = generateColumn("bounds", { x: 0, z: 0 }, 0, 127, catalog); expect(sections.every((section) => section.coord.y >= 0 && section.coord.y <= 7)).toBe(true); const bottom = sections.find((section) => section.coord.y === 0); expect(bottom).toBeDefined(); for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) expect(bottom?.blocks[z * 16 + x]).toBe(4); });
  it("produces plains grass and wasteland stone surfaces across sampled columns", () => { const values = new Set<number>(); for (let z = -8; z <= 8; z += 2) for (let x = -8; x <= 8; x += 2) for (const section of generateColumn("biomes", { x, z }, 0, 127, catalog)) for (const block of section.blocks) if (block === 1 || block === 3) values.add(block); expect(values).toEqual(new Set([1, 3])); });
});

describe("registered terrain features", () => {
  const tree = { id: "core:oak_tree", kind: "tree" as const, log: 5, leaves: 6, support: 1, minHeight: 4, maxHeight: 4, canopyRadius: 2 };
  const tallGrass = { id: "core:tall_grass", kind: "plant" as const, block: 7, support: 1, height: 2 as const };
  const flatBiome = (features: GenerationCatalog["biomes"][number]["features"]): GenerationCatalog["biomes"][number] => ({ id: "test:feature_biome", baseHeight: 20, broadAmplitude: 0, detailAmplitude: 0, frequency: 0.01, surface: 1, subsurface: 2, subsurfaceDepth: 3, stone: 3, features });
  const blockAt = (sections: ReturnType<typeof generateColumn>, x: number, y: number, z: number): number => sections.find((section) => section.coord.y === Math.floor(y / 16))?.blocks[(y % 16) * 256 + z * 16 + x] ?? 0;

  it("reconstructs complete trees across column borders independent of generation order", () => {
    const featureCatalog: GenerationCatalog = { air: 0, bedrock: 4, biomes: [flatBiome([{ feature: tree, chance: 1, spacing: 1 }])] };
    const left = generateColumn("crossing-trees", { x: 0, z: 0 }, 0, 127, featureCatalog); const right = generateColumn("crossing-trees", { x: 1, z: 0 }, 0, 127, featureCatalog);
    const rightAgain = generateColumn("crossing-trees", { x: 1, z: 0 }, 0, 127, featureCatalog); const leftAgain = generateColumn("crossing-trees", { x: 0, z: 0 }, 0, 127, featureCatalog);
    expect(hashSections(left)).toBe(hashSections(leftAgain)); expect(hashSections(right)).toBe(hashSections(rightAgain));
    let joinedTreeBlocks = 0; for (let y = 21; y < 30; y++) for (let z = 0; z < 16; z++) if (blockAt(left, 15, y, z) >= 5 && blockAt(right, 0, y, z) >= 5) joinedTreeBlocks++;
    expect(joinedTreeBlocks).toBeGreaterThan(0);
  });
  it("places two-block vegetation after terrain across vertical sections", () => {
    const biome = flatBiome([{ feature: tallGrass, chance: 1 }]); biome.baseHeight = 30;
    const featureCatalog: GenerationCatalog = { air: 0, bedrock: 4, biomes: [biome] };
    const sections = generateColumn("tall-plants", { x: 0, z: 0 }, 0, 127, featureCatalog);
    expect(blockAt(sections, 4, 30, 4)).toBe(1); expect(blockAt(sections, 4, 31, 4)).toBe(7); expect(blockAt(sections, 4, 32, 4)).toBe(7);
  });
});

describe("integrated underground generation", () => {
  it("carves caves and distributes volumetric cave-biome rock without damaging the surface", () => {
    const undergroundCatalog: GenerationCatalog = {
      air: 0, bedrock: 4,
      biomes: [{ id: "test:flat", baseHeight: 60, broadAmplitude: 0, detailAmplitude: 0, frequency: 0.01, surface: 1, subsurface: 2, subsurfaceDepth: 3, stone: 3, features: [] }],
      caveBiomes: [{
        id: "test:underground", minY: 2, maxY: 58, selectionScale: 0.01, rockPalette: [8, 9], rockScale: 0.08, rockThreshold: -0.25,
        carvers: [
          { kind: "spaghetti", minY: 4, maxY: 55, frequency: 0.04, threshold: 0.3 },
          { kind: "open", minY: 4, maxY: 45, frequency: 0.02, threshold: 0.25 },
          { kind: "classic", minY: 4, maxY: 55, frequency: 0.06, threshold: 0.1 },
        ],
      }],
    };
    const sections = generateColumn("underground", { x: 2, z: -3 }, 0, 127, undergroundCatalog); let caves = 0; let rocks = 0;
    for (const section of sections) for (let index = 0; index < section.blocks.length; index++) { const y = section.coord.y * 16 + Math.floor(index / 256); const block = section.blocks[index]; if (y > 2 && y < 56 && block === 0) caves++; if (block === 8 || block === 9) rocks++; }
    expect(caves).toBeGreaterThan(0); expect(rocks).toBeGreaterThan(0);
    const surfaceSection = sections.find((section) => section.coord.y === 3); expect(surfaceSection?.blocks[(60 % 16) * 256]).toBe(1);
  });
});
