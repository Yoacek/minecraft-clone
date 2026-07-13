import type { RuntimeContent } from "../../content/content";
import type { BiomeDefinition, TerrainFeatureDefinition } from "../../content/types";
import type { GenerationCatalog, RuntimeBiomeTerrain, RuntimeFeature } from "./generateColumn";

const compileFeature = (content: RuntimeContent, feature: TerrainFeatureDefinition): RuntimeFeature => feature.kind === "tree" ? {
  ...feature, log: content.blockId(feature.log), leaves: content.blockId(feature.leaves), support: content.blockId(feature.support),
} : {
  ...feature, block: content.blockId(feature.block),
  support: content.blockId(content.registries.blocks.get(feature.block).plant?.support ?? "core:grass"),
  height: content.registries.blocks.get(feature.block).plant?.height ?? 1,
};

const compileBiome = (content: RuntimeContent, biome: BiomeDefinition): RuntimeBiomeTerrain => ({
  id: biome.id, ...biome.terrain,
  surface: content.blockId(biome.terrain.surface), subsurface: content.blockId(biome.terrain.subsurface), stone: content.blockId(biome.terrain.stone),
  features: biome.features.map((placement) => ({ ...placement, feature: compileFeature(content, content.registries.features.get(placement.feature)) })),
});

export const createGenerationCatalog = (content: RuntimeContent): GenerationCatalog => ({
  air: content.blockId("core:air"), bedrock: content.blockId("core:bedrock"),
  biomes: content.registries.biomes.values().map((biome) => compileBiome(content, biome)).sort((a, b) => a.id.localeCompare(b.id)),
});
