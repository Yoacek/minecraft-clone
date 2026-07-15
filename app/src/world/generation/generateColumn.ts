import { SECTION_VOLUME } from "../../shared/config";
import type { ColumnCoord, SectionCoord } from "../chunks/coordinates";
import { floorDiv, sectionIndex } from "../chunks/coordinates";
import { coordinateRandom, fbm2, hashSeed, valueNoise2 } from "./noise";
import { activeCaveCarvers, sampleCaveBiome, sampleCaveRock, type RuntimeCaveBiome } from "./caves";

export interface RuntimeTreeFeature {
  id: string; kind: "tree"; log: number; leaves: number; support: number;
  minHeight: number; maxHeight: number; canopyRadius: number;
}
export interface RuntimePlantFeature { id: string; kind: "plant"; block: number; support: number; height: 1 | 2 }
export type RuntimeFeature = RuntimeTreeFeature | RuntimePlantFeature;
export interface RuntimeFeaturePlacement { feature: RuntimeFeature; chance: number; spacing?: number }

export interface RuntimeBiomeTerrain {
  id: string;
  baseHeight: number;
  broadAmplitude: number;
  detailAmplitude: number;
  frequency: number;
  surface: number;
  subsurface: number;
  subsurfaceDepth: number;
  stone: number;
  features: readonly RuntimeFeaturePlacement[];
}

export interface GenerationCatalog { air: number; bedrock: number; biomes: readonly RuntimeBiomeTerrain[]; caveBiomes?: readonly RuntimeCaveBiome[] }
export interface GeneratedSection { coord: SectionCoord; blocks: Uint16Array }
export interface TerrainSample { biome: RuntimeBiomeTerrain; height: number }

const smoothstep = (edge0: number, edge1: number, value: number): number => {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

export function sampleTerrain(seed: number, worldX: number, worldZ: number, catalog: GenerationCatalog, minBlockY: number, maxBlockY: number): TerrainSample {
  if (catalog.biomes.length === 0) throw new Error("Generation requires at least one biome");
  const selector = valueNoise2(seed ^ 0x5f3759df, worldX * 0.002, worldZ * 0.002);
  const selection = (selector + 1) * 0.5 * Math.max(0, catalog.biomes.length - 1);
  const lowIndex = Math.floor(selection); const highIndex = Math.min(catalog.biomes.length - 1, lowIndex + 1);
  const low = catalog.biomes[lowIndex] as RuntimeBiomeTerrain; const high = catalog.biomes[highIndex] as RuntimeBiomeTerrain;
  const biomeHeight = (biome: RuntimeBiomeTerrain): number => {
    const salt = hashSeed(biome.id);
    return biome.baseHeight + fbm2(seed ^ salt, worldX * biome.frequency, worldZ * biome.frequency) * biome.broadAmplitude
      + valueNoise2(seed ^ salt ^ 0xabcddcba, worldX * biome.frequency * 5, worldZ * biome.frequency * 5) * biome.detailAmplitude;
  };
  const blend = smoothstep(0, 1, selection - lowIndex); const lowHeight = biomeHeight(low); const highHeight = biomeHeight(high);
  return { biome: catalog.biomes[Math.round(selection)] as RuntimeBiomeTerrain, height: Math.max(minBlockY, Math.min(maxBlockY, Math.round(lowHeight + (highHeight - lowHeight) * blend))) };
}

export function generateColumn(seedText: string, coord: ColumnCoord, minBlockY: number, maxBlockY: number, catalog: GenerationCatalog): GeneratedSection[] {
  const seed = hashSeed(seedText);
  const buffers = new Map<number, Uint16Array>(); const samples = new Map<string, TerrainSample>();
  const minX = coord.x * 16; const minZ = coord.z * 16; const maxX = minX + 15; const maxZ = minZ + 15;
  const getBuffer = (sectionY: number): Uint16Array => { const existing = buffers.get(sectionY); if (existing) return existing; const created = new Uint16Array(SECTION_VOLUME); buffers.set(sectionY, created); return created; };
  const localBlock = (worldX: number, worldY: number, worldZ: number): number => {
    if (worldX < minX || worldX > maxX || worldZ < minZ || worldZ > maxZ || worldY < minBlockY || worldY > maxBlockY) return catalog.air;
    const sectionY = floorDiv(worldY, 16); const blocks = buffers.get(sectionY); if (!blocks) return catalog.air;
    return blocks[sectionIndex(worldX - minX, ((worldY % 16) + 16) % 16, worldZ - minZ)] ?? catalog.air;
  };
  const setLocal = (worldX: number, worldY: number, worldZ: number, block: number, replace: "always" | "air" = "always"): void => {
    if (worldX < minX || worldX > maxX || worldZ < minZ || worldZ > maxZ || worldY < minBlockY || worldY > maxBlockY) return;
    if (replace === "air" && localBlock(worldX, worldY, worldZ) !== catalog.air) return;
    const sectionY = floorDiv(worldY, 16); getBuffer(sectionY)[sectionIndex(worldX - minX, ((worldY % 16) + 16) % 16, worldZ - minZ)] = block;
  };

  // 1. Terrain, volumetric geology/caves, and 2. biome surface.
  for (let localZ = 0; localZ < 16; localZ++) for (let localX = 0; localX < 16; localX++) {
    const worldX = minX + localX; const worldZ = minZ + localZ; const sample = sampleTerrain(seed, worldX, worldZ, catalog, minBlockY, maxBlockY); samples.set(`${worldX},${worldZ}`, sample);
    for (let worldY = minBlockY; worldY <= sample.height; worldY++) {
      let block = sample.biome.stone;
      if (worldY === 0) block = catalog.bedrock;
      else if (worldY === sample.height) block = sample.biome.surface;
      else if (worldY > sample.height - sample.biome.subsurfaceDepth) block = sample.biome.subsurface;
      else {
        const caveBiome = sampleCaveBiome(seed, worldX, worldY, worldZ, catalog.caveBiomes ?? []);
        if (caveBiome) {
          block = sampleCaveRock(seed, worldX, worldY, worldZ, caveBiome) ?? block;
          // Keep a stable roof below the surface and never carve the bedrock floor.
          if (worldY > minBlockY + 1 && worldY <= sample.height - 5 && activeCaveCarvers(seed, worldX, worldY, worldZ, caveBiome).length > 0) block = catalog.air;
        }
      }
      setLocal(worldX, worldY, worldZ, block);
    }
  }

  // 3. Trees. Candidate anchors belong to global spacing cells, so every column independently reconstructs crossing trees.
  const treeConfigurations = new Map<string, RuntimeFeaturePlacement>();
  for (const biome of catalog.biomes) for (const placement of biome.features) if (placement.feature.kind === "tree" && placement.spacing) treeConfigurations.set(`${placement.feature.id}:${placement.spacing}`, placement);
  for (const configuration of [...treeConfigurations.values()].sort((a, b) => `${a.feature.id}:${a.spacing}`.localeCompare(`${b.feature.id}:${b.spacing}`))) {
    const feature = configuration.feature as RuntimeTreeFeature; const spacing = configuration.spacing as number; const radius = feature.canopyRadius;
    for (let cellZ = floorDiv(minZ - radius, spacing); cellZ <= floorDiv(maxZ + radius, spacing); cellZ++) for (let cellX = floorDiv(minX - radius, spacing); cellX <= floorDiv(maxX + radius, spacing); cellX++) {
      const salt = hashSeed(feature.id); const anchorX = cellX * spacing + Math.floor(coordinateRandom(seed, cellX, cellZ, salt) * spacing); const anchorZ = cellZ * spacing + Math.floor(coordinateRandom(seed, cellX, cellZ, salt ^ 0x68bc21eb) * spacing);
      const ground = sampleTerrain(seed, anchorX, anchorZ, catalog, minBlockY, maxBlockY); const active = ground.biome.features.find((placement) => placement.feature.id === feature.id && placement.spacing === spacing);
      if (!active || coordinateRandom(seed, cellX, cellZ, salt ^ 0x2f6e2b1) >= active.chance || ground.biome.surface !== feature.support) continue;
      const height = feature.minHeight + Math.floor(coordinateRandom(seed, cellX, cellZ, salt ^ 0x51ed270b) * (feature.maxHeight - feature.minHeight + 1)); const crownY = ground.height + height;
      for (let y = ground.height + 1; y <= crownY; y++) setLocal(anchorX, y, anchorZ, feature.log);
      for (let dy = -2; dy <= 1; dy++) {
        const layerRadius = dy === 1 ? Math.max(1, radius - 1) : radius;
        for (let dz = -layerRadius; dz <= layerRadius; dz++) for (let dx = -layerRadius; dx <= layerRadius; dx++) {
          if (Math.abs(dx) === layerRadius && Math.abs(dz) === layerRadius && dy !== -1 && coordinateRandom(seed, anchorX + dx, anchorZ + dz, salt ^ dy) < 0.45) continue;
          setLocal(anchorX + dx, crownY + dy, anchorZ + dz, feature.leaves, "air");
        }
      }
    }
  }

  // 4. Grass vegetation. Two-block plants are placed atomically and may cross section boundaries.
  for (let worldZ = minZ; worldZ <= maxZ; worldZ++) for (let worldX = minX; worldX <= maxX; worldX++) {
    const sample = samples.get(`${worldX},${worldZ}`) as TerrainSample;
    const plants = sample.biome.features.filter((placement) => placement.feature.kind === "plant").sort((a, b) => (b.feature as RuntimePlantFeature).height - (a.feature as RuntimePlantFeature).height || a.feature.id.localeCompare(b.feature.id));
    for (const placement of plants) {
      const feature = placement.feature as RuntimePlantFeature; const y = sample.height + 1;
      if (localBlock(worldX, sample.height, worldZ) !== feature.support || localBlock(worldX, y, worldZ) !== catalog.air || (feature.height === 2 && localBlock(worldX, y + 1, worldZ) !== catalog.air)) continue;
      if (coordinateRandom(seed, worldX, worldZ, hashSeed(feature.id)) >= placement.chance) continue;
      setLocal(worldX, y, worldZ, feature.block); if (feature.height === 2) setLocal(worldX, y + 1, worldZ, feature.block); break;
    }
  }

  return [...buffers.entries()].sort(([a], [b]) => a - b).filter(([, blocks]) => blocks.some((block) => block !== catalog.air)).map(([y, blocks]) => ({ coord: { x: coord.x, y, z: coord.z }, blocks }));
}
