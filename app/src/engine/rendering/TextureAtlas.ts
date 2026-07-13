import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { Texture } from "@babylonjs/core/Materials/Textures/texture";
import "@babylonjs/core/Engines/WebGPU/Extensions/engine.dynamicTexture";
import type { Scene } from "@babylonjs/core/scene";
import type { RuntimeContent } from "../../content/content";
import type { FaceName, TextureSource } from "../../content/types";
import type { MeshingBlockInfo, MeshingCatalog } from "../../world/meshing/meshSection";

const faceNames: readonly FaceName[] = ["top", "bottom", "north", "south", "east", "west"];
const TILE_SIZE = 16;
const GUTTER = 1;
const TILE_STRIDE = TILE_SIZE + GUTTER * 2;
const textureKey = (texture: TextureSource): string => `${texture.source}|${texture.overlay ?? ""}|${texture.tint ?? ""}`;

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => image.naturalWidth === 16 && image.naturalHeight === 16 ? resolve(image) : reject(new Error(`${url} must be 16x16`));
    image.onerror = () => reject(new Error(url)); image.src = url;
  });
}

function applyTint(context: CanvasRenderingContext2D, mask: CanvasImageSource, tint: string): void {
  context.globalCompositeOperation = "multiply"; context.fillStyle = tint; context.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
  context.globalCompositeOperation = "destination-in"; context.drawImage(mask, 0, 0, TILE_SIZE, TILE_SIZE); context.globalCompositeOperation = "source-over";
}

function extrudeTile(context: CanvasRenderingContext2D, tileCanvas: HTMLCanvasElement, x: number, y: number): void {
  context.drawImage(tileCanvas, 0, 0, TILE_SIZE, TILE_SIZE, x, y, TILE_SIZE, TILE_SIZE);
  context.drawImage(tileCanvas, 0, 0, TILE_SIZE, 1, x, y - 1, TILE_SIZE, 1);
  context.drawImage(tileCanvas, 0, TILE_SIZE - 1, TILE_SIZE, 1, x, y + TILE_SIZE, TILE_SIZE, 1);
  context.drawImage(tileCanvas, 0, 0, 1, TILE_SIZE, x - 1, y, 1, TILE_SIZE);
  context.drawImage(tileCanvas, TILE_SIZE - 1, 0, 1, TILE_SIZE, x + TILE_SIZE, y, 1, TILE_SIZE);
  context.drawImage(tileCanvas, 0, 0, 1, 1, x - 1, y - 1, 1, 1);
  context.drawImage(tileCanvas, TILE_SIZE - 1, 0, 1, 1, x + TILE_SIZE, y - 1, 1, 1);
  context.drawImage(tileCanvas, 0, TILE_SIZE - 1, 1, 1, x - 1, y + TILE_SIZE, 1, 1);
  context.drawImage(tileCanvas, TILE_SIZE - 1, TILE_SIZE - 1, 1, 1, x + TILE_SIZE, y + TILE_SIZE, 1, 1);
}

async function drawTexture(context: CanvasRenderingContext2D, tile: number, grid: number, source: TextureSource): Promise<void> {
  const tileCanvas = document.createElement("canvas"); tileCanvas.width = TILE_SIZE; tileCanvas.height = TILE_SIZE;
  const tileContext = tileCanvas.getContext("2d"); if (!tileContext) throw new Error("Canvas 2D is unavailable"); tileContext.imageSmoothingEnabled = false;
  const base = await loadImage(source.source); tileContext.drawImage(base, 0, 0, TILE_SIZE, TILE_SIZE);
  if (source.overlay) {
    const overlay = await loadImage(source.overlay);
    const layer = document.createElement("canvas"); layer.width = TILE_SIZE; layer.height = TILE_SIZE;
    const layerContext = layer.getContext("2d"); if (!layerContext) throw new Error("Canvas 2D is unavailable");
    layerContext.imageSmoothingEnabled = false; layerContext.drawImage(overlay, 0, 0);
    if (source.tint) applyTint(layerContext, overlay, source.tint);
    tileContext.drawImage(layer, 0, 0);
  } else if (source.tint) {
    applyTint(tileContext, base, source.tint);
  }
  const x = (tile % grid) * TILE_STRIDE + GUTTER; const y = Math.floor(tile / grid) * TILE_STRIDE + GUTTER;
  extrudeTile(context, tileCanvas, x, y);
}

export function createAtlasLayout(tileCount: number): { grid: number; pixelSize: number; tileUvs: MeshingCatalog["tileUvs"] } {
  const grid = Math.max(1, Math.ceil(Math.sqrt(tileCount))); const pixelSize = grid * TILE_STRIDE;
  const tileUvs = Array.from({ length: tileCount }, (_, tile) => {
    const x = (tile % grid) * TILE_STRIDE + GUTTER; const y = Math.floor(tile / grid) * TILE_STRIDE + GUTTER;
    return { u0: x / pixelSize, v0: y / pixelSize, u1: (x + TILE_SIZE) / pixelSize, v1: (y + TILE_SIZE) / pixelSize };
  });
  return { grid, pixelSize, tileUvs };
}

export interface AtlasResult { texture: DynamicTexture; catalog: MeshingCatalog; tileByBlock: ReadonlyMap<number, number> }

export async function buildTextureAtlas(content: RuntimeContent, scene: Scene): Promise<AtlasResult> {
  const sources = new Map<string, TextureSource>();
  for (const block of content.registries.blocks.values()) {
    if (block.textures) for (const texture of Object.values(block.textures)) sources.set(textureKey(texture), texture);
    for (const texture of Object.values(block.crossTextures ?? {})) if (texture) sources.set(textureKey(texture), texture);
  }
  const entries = [...sources.entries()]; const { grid, pixelSize, tileUvs } = createAtlasLayout(entries.length);
  if (pixelSize > scene.getEngine().getCaps().maxTextureSize) throw new Error(`Block texture atlas ${pixelSize}px exceeds this GPU's ${scene.getEngine().getCaps().maxTextureSize}px limit`);
  const canvas = document.createElement("canvas"); canvas.width = pixelSize; canvas.height = pixelSize;
  const context = canvas.getContext("2d", { alpha: true }); if (!context) throw new Error("Canvas 2D is unavailable");
  context.imageSmoothingEnabled = false;
  const tiles = new Map(entries.map(([key], index) => [key, index]));
  await Promise.all(entries.map(([, source], index) => drawTexture(context, index, grid, source)));
  const texture = new DynamicTexture("block-atlas", canvas, scene, false, Texture.NEAREST_SAMPLINGMODE);
  texture.wrapU = Texture.CLAMP_ADDRESSMODE; texture.wrapV = Texture.CLAMP_ADDRESSMODE; texture.hasAlpha = true; texture.update(false);
  const blocks: MeshingBlockInfo[] = content.blockIds.runtimeToId.map((id) => {
    const definition = content.registries.blocks.get(id);
    const faceTiles = Object.fromEntries(faceNames.map((face) => [face, definition.textures ? tiles.get(textureKey(definition.textures[face])) ?? 0 : 0])) as Record<FaceName, number>;
    const crossTiles = definition.crossTextures ? Object.fromEntries(Object.entries(definition.crossTextures).map(([part, texture]) => [part, texture ? tiles.get(textureKey(texture)) : undefined])) : undefined;
    return { opaque: definition.opaque, layer: definition.renderLayer, model: definition.model ?? "cube", tiles: faceTiles, ...(crossTiles ? { crossTiles } : {}) };
  });
  const tileByBlock = new Map<number, number>(blocks.map((block, index) => [index, block.tiles.top]));
  return { texture, catalog: { blocks, tileUvs }, tileByBlock };
}
