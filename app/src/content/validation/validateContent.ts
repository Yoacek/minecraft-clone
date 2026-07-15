import type { ContentRegistries } from "../content";
import type { TextureSource } from "../types";

export type TextureProbe = (url: string) => Promise<void>;

export async function validateContent(registries: ContentRegistries, probe?: TextureProbe): Promise<void> {
  const errors: string[] = [];
  if (!registries.blocks.has("core:air")) errors.push("Missing required technical block core:air");
  for (const block of registries.blocks.values()) {
    if ((block.model ?? "cube") === "cube" && block.id !== "core:air" && !block.textures) errors.push(`${block.id}: cube blocks require face textures`);
    if (block.model === "cross" && !block.crossTextures?.single && !(block.crossTextures?.bottom && block.crossTextures.top)) errors.push(`${block.id}: crossed blocks require single or bottom/top textures`);
    if (block.plant && !registries.blocks.has(block.plant.support)) errors.push(`${block.id}: missing plant support ${block.plant.support}`);
    if (block.drops && !registries.items.has(block.drops)) errors.push(`${block.id}: missing drop item ${block.drops}`);
  }
  for (const item of registries.items.values()) {
    if (!Number.isInteger(item.maxStack) || item.maxStack < 1) errors.push(`${item.id}: invalid maxStack`);
    if (item.placeBlock && !registries.blocks.has(item.placeBlock)) errors.push(`${item.id}: missing place block ${item.placeBlock}`);
  }
  for (const biome of registries.biomes.values()) {
    const ids = [biome.terrain.surface, biome.terrain.subsurface, biome.terrain.stone];
    for (const id of ids) if (!registries.blocks.has(id)) errors.push(`${biome.id}: missing block ${id}`);
    for (const placement of biome.features) {
      if (!registries.features.has(placement.feature)) errors.push(`${biome.id}: missing feature ${placement.feature}`);
      if (!(placement.chance >= 0 && placement.chance <= 1)) errors.push(`${biome.id}: invalid feature chance for ${placement.feature}`);
      if (placement.spacing !== undefined && (!Number.isInteger(placement.spacing) || placement.spacing < 1)) errors.push(`${biome.id}: invalid feature spacing for ${placement.feature}`);
    }
  }
  for (const biome of registries.caveBiomes.values()) {
    if (!Number.isInteger(biome.minY) || !Number.isInteger(biome.maxY) || biome.maxY < biome.minY) errors.push(`${biome.id}: invalid vertical range`);
    if (!(biome.selectionScale > 0) || !(biome.rockScale > 0) || !(biome.rockThreshold >= -1 && biome.rockThreshold <= 1)) errors.push(`${biome.id}: invalid cave biome noise settings`);
    if (biome.rockPalette.length === 0) errors.push(`${biome.id}: empty rock palette`);
    for (const id of biome.rockPalette) if (!registries.blocks.has(id)) errors.push(`${biome.id}: missing rock ${id}`);
    for (const carver of biome.carvers) if (!Number.isInteger(carver.minY) || !Number.isInteger(carver.maxY) || carver.maxY < carver.minY || !(carver.frequency > 0) || !(carver.threshold > 0 && carver.threshold < 1)) errors.push(`${biome.id}: invalid ${carver.kind} carver`);
  }
  for (const feature of registries.features.values()) {
    if (feature.kind === "tree") {
      if (!registries.blocks.has(feature.log)) errors.push(`${feature.id}: missing log ${feature.log}`);
      if (!registries.blocks.has(feature.leaves)) errors.push(`${feature.id}: missing leaves ${feature.leaves}`);
      if (!registries.blocks.has(feature.support)) errors.push(`${feature.id}: missing support ${feature.support}`);
      if (!Number.isInteger(feature.minHeight) || !Number.isInteger(feature.maxHeight) || feature.minHeight < 1 || feature.maxHeight < feature.minHeight) errors.push(`${feature.id}: invalid tree height`);
    } else if (!registries.blocks.has(feature.block)) errors.push(`${feature.id}: missing plant block ${feature.block}`);
  }
  for (const recipe of registries.recipes.values()) {
    for (const id of [...recipe.ingredients, recipe.output]) if (!registries.items.has(id)) errors.push(`${recipe.id}: missing item ${id}`);
  }
  if (probe) {
    const sources = new Map<string, TextureSource>();
    for (const block of registries.blocks.values()) {
      for (const texture of Object.values(block.textures ?? {})) sources.set(`${texture.source}|${texture.overlay ?? ""}|${texture.tint ?? ""}`, texture);
      for (const texture of Object.values(block.crossTextures ?? {})) if (texture) sources.set(`${texture.source}|${texture.overlay ?? ""}|${texture.tint ?? ""}`, texture);
    }
    for (const item of registries.items.values()) if (item.icon) sources.set(`${item.icon.source}|${item.icon.overlay ?? ""}|${item.icon.tint ?? ""}`, item.icon);
    await Promise.all([...sources.values()].map(async (texture) => {
      try {
        await probe(texture.source);
        if (texture.overlay) await probe(texture.overlay);
      } catch (error) {
        errors.push(`Texture failed to load: ${error instanceof Error ? error.message : String(error)}`);
      }
    }));
  }
  if (errors.length) throw new Error(`Content validation failed:\n- ${errors.join("\n- ")}`);
}
