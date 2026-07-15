import type { NamespacedId, Vec3 } from "../shared/types";

export type RenderLayer = "opaque" | "cutout" | "transparent";
export type FaceName = "top" | "bottom" | "north" | "south" | "east" | "west";

export interface TextureSource {
  source: string;
  tint?: string;
  overlay?: string;
}

export type FaceTextures = Record<FaceName, TextureSource>;

export interface BlockBehaviorContext {
  position: Vec3;
  getBlock(position: Vec3): NamespacedId;
  setBlock(position: Vec3, id: NamespacedId): boolean;
  scheduleTick(position: Vec3, delayTicks: number): void;
}

export interface BlockDefinition {
  id: NamespacedId;
  displayName: string;
  solid: boolean;
  opaque: boolean;
  breakable: boolean;
  renderLayer: RenderLayer;
  textures?: FaceTextures;
  model?: "cube" | "cross";
  crossTextures?: { single?: TextureSource; bottom?: TextureSource; top?: TextureSource };
  plant?: { support: NamespacedId; height: 1 | 2 };
  tags?: readonly string[];
  drops?: NamespacedId;
  onPlace?: (context: BlockBehaviorContext) => void;
  onBreak?: (context: BlockBehaviorContext) => void;
  onInteract?: (context: BlockBehaviorContext) => void;
  onTick?: (context: BlockBehaviorContext) => void;
  onNeighborChanged?: (context: BlockBehaviorContext) => void;
  getDrops?: (context: BlockBehaviorContext) => readonly NamespacedId[];
}

export interface ItemDefinition {
  id: NamespacedId;
  displayName: string;
  placeBlock?: NamespacedId;
  icon?: TextureSource;
  maxStack: number;
}

export interface BiomeDefinition {
  id: NamespacedId;
  displayName: string;
  terrain: {
    baseHeight: number;
    broadAmplitude: number;
    detailAmplitude: number;
    frequency: number;
    surface: NamespacedId;
    subsurface: NamespacedId;
    subsurfaceDepth: number;
    stone: NamespacedId;
  };
  features: readonly BiomeFeaturePlacement[];
}

export interface BiomeFeaturePlacement {
  feature: NamespacedId;
  chance: number;
  spacing?: number;
}

export type CaveCarverKind = "spaghetti" | "open" | "classic";

export interface CaveCarverDefinition {
  kind: CaveCarverKind;
  minY: number;
  maxY: number;
  frequency: number;
  threshold: number;
}

/** A volumetric biome selected from world X/Y/Z, independently of surface biomes. */
export interface CaveBiomeDefinition {
  id: NamespacedId;
  displayName: string;
  minY: number;
  maxY: number;
  selectionScale: number;
  carvers: readonly CaveCarverDefinition[];
  rockPalette: readonly NamespacedId[];
  rockScale: number;
  rockThreshold: number;
}

export interface RecipeDefinition { id: NamespacedId; ingredients: readonly NamespacedId[]; output: NamespacedId }
export interface MobDefinition { id: NamespacedId; displayName: string; tags: readonly string[] }
export interface TreeFeatureDefinition {
  id: NamespacedId;
  kind: "tree";
  log: NamespacedId;
  leaves: NamespacedId;
  support: NamespacedId;
  minHeight: number;
  maxHeight: number;
  canopyRadius: number;
}

export interface PlantFeatureDefinition {
  id: NamespacedId;
  kind: "plant";
  block: NamespacedId;
}

export type TerrainFeatureDefinition = TreeFeatureDefinition | PlantFeatureDefinition;

export interface ContentModule {
  blocks?: readonly BlockDefinition[];
  items?: readonly ItemDefinition[];
  biomes?: readonly BiomeDefinition[];
  caveBiomes?: readonly CaveBiomeDefinition[];
  recipes?: readonly RecipeDefinition[];
  mobs?: readonly MobDefinition[];
  features?: readonly TerrainFeatureDefinition[];
}
