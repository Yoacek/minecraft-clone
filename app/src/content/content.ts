import type { NamespacedId } from "../shared/types";
import type { BiomeDefinition, BlockDefinition, CaveBiomeDefinition, ContentModule, ItemDefinition, MobDefinition, RecipeDefinition, TerrainFeatureDefinition } from "./types";
import { compileRuntimeIds, Registry, type RuntimeIdMap } from "./registry/Registry";

export interface ContentRegistries {
  blocks: Registry<BlockDefinition>;
  items: Registry<ItemDefinition>;
  biomes: Registry<BiomeDefinition>;
  caveBiomes: Registry<CaveBiomeDefinition>;
  recipes: Registry<RecipeDefinition>;
  mobs: Registry<MobDefinition>;
  features: Registry<TerrainFeatureDefinition>;
}

export interface RuntimeContent {
  registries: ContentRegistries;
  blockIds: RuntimeIdMap;
  blockId(id: NamespacedId): number;
  blockByRuntime(id: number): BlockDefinition;
}

export function createRegistries(): ContentRegistries {
  return {
    blocks: new Registry("block"), items: new Registry("item"), biomes: new Registry("biome"), caveBiomes: new Registry("cave biome"),
    recipes: new Registry("recipe"), mobs: new Registry("mob"), features: new Registry("terrain feature"),
  };
}

export function registerModules(registries: ContentRegistries, modules: readonly ContentModule[]): void {
  for (const module of modules) {
    for (const entry of module.blocks ?? []) registries.blocks.register(entry);
    for (const entry of module.items ?? []) registries.items.register(entry);
    for (const entry of module.biomes ?? []) registries.biomes.register(entry);
    for (const entry of module.caveBiomes ?? []) registries.caveBiomes.register(entry);
    for (const entry of module.recipes ?? []) registries.recipes.register(entry);
    for (const entry of module.mobs ?? []) registries.mobs.register(entry);
    for (const entry of module.features ?? []) registries.features.register(entry);
  }
}

export async function loadContent(): Promise<ContentRegistries> {
  const discovered = import.meta.glob<{ default: ContentModule }>("./definitions/**/*.content.ts", { eager: true });
  const registries = createRegistries();
  registerModules(registries, Object.values(discovered).map((entry) => entry.default));
  return registries;
}

export function compileContent(registries: ContentRegistries): RuntimeContent {
  for (const registry of Object.values(registries)) registry.freeze();
  const blockIds = compileRuntimeIds(registries.blocks, "core:air");
  return {
    registries,
    blockIds,
    blockId(id) {
      const runtime = blockIds.idToRuntime.get(id);
      if (runtime === undefined) throw new Error(`No runtime block ID for ${id}`);
      return runtime;
    },
    blockByRuntime(id) {
      const stable = blockIds.runtimeToId[id];
      if (!stable) throw new Error(`Invalid runtime block ID ${id}`);
      return registries.blocks.get(stable);
    },
  };
}
