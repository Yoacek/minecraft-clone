import type { FaceName, RenderLayer } from "../../content/types";
import { SECTION_VOLUME } from "../../shared/config";
import type { SectionCoord } from "../chunks/coordinates";
import { sectionIndex } from "../chunks/coordinates";

export interface MeshingBlockInfo {
  opaque: boolean;
  layer: RenderLayer;
  model: "cube" | "cross";
  tiles: Record<FaceName, number>;
  crossTiles?: { single?: number; bottom?: number; top?: number };
}
export interface AtlasTileUv { u0: number; v0: number; u1: number; v1: number }
export interface MeshingCatalog { blocks: readonly MeshingBlockInfo[]; tileUvs: readonly AtlasTileUv[] }
export type NeighborBorders = Partial<Record<FaceName, Uint16Array>>;
export interface MeshGeometry { positions: Float32Array; normals: Float32Array; uvs: Float32Array; indices: Uint32Array }
export type LayerGeometry = Record<RenderLayer, MeshGeometry>;

interface FaceTemplate { name: FaceName; direction: readonly [number, number, number]; vertices: readonly (readonly [number, number, number])[] }
const FACES: readonly FaceTemplate[] = [
  { name: "west", direction: [-1, 0, 0], vertices: [[0,0,1],[0,0,0],[0,1,0],[0,1,1]] },
  { name: "east", direction: [1, 0, 0], vertices: [[1,0,0],[1,0,1],[1,1,1],[1,1,0]] },
  { name: "bottom", direction: [0, -1, 0], vertices: [[0,0,0],[0,0,1],[1,0,1],[1,0,0]] },
  { name: "top", direction: [0, 1, 0], vertices: [[0,1,1],[0,1,0],[1,1,0],[1,1,1]] },
  { name: "north", direction: [0, 0, -1], vertices: [[0,0,0],[1,0,0],[1,1,0],[0,1,0]] },
  { name: "south", direction: [0, 0, 1], vertices: [[1,0,1],[0,0,1],[0,1,1],[1,1,1]] },
];

const emptyLists = () => ({ positions: [] as number[], normals: [] as number[], uvs: [] as number[], indices: [] as number[] });

function borderIndex(face: FaceName, x: number, y: number, z: number): number {
  return face === "top" || face === "bottom" ? z * 16 + x : face === "east" || face === "west" ? y * 16 + z : y * 16 + x;
}

export function meshSection(_coord: SectionCoord, blocks: Uint16Array, neighbors: NeighborBorders, catalog: MeshingCatalog): LayerGeometry {
  if (blocks.length !== SECTION_VOLUME) throw new Error("Invalid center section size");
  const output = { opaque: emptyLists(), cutout: emptyLists(), transparent: emptyLists() };
  const neighborAt = (x: number, y: number, z: number, face: FaceTemplate): number => {
    if (x >= 0 && x < 16 && y >= 0 && y < 16 && z >= 0 && z < 16) return blocks[sectionIndex(x, y, z)] ?? 0;
    return neighbors[face.name]?.[borderIndex(face.name, Math.max(0, Math.min(15, x)), Math.max(0, Math.min(15, y)), Math.max(0, Math.min(15, z)))] ?? 0;
  };
  for (let y = 0; y < 16; y++) for (let z = 0; z < 16; z++) for (let x = 0; x < 16; x++) {
    const blockId = blocks[sectionIndex(x, y, z)] ?? 0;
    if (blockId === 0) continue;
    const block = catalog.blocks[blockId]; if (!block) continue;
    if (block.model === "cross") {
      const above = neighborAt(x, y + 1, z, FACES[3] as FaceTemplate); const below = neighborAt(x, y - 1, z, FACES[2] as FaceTemplate);
      const tile = block.crossTiles?.single ?? (above === blockId ? block.crossTiles?.bottom : below === blockId ? block.crossTiles?.top : block.crossTiles?.bottom);
      const uv = tile === undefined ? undefined : catalog.tileUvs[tile]; if (!uv) throw new Error(`Missing crossed-plane atlas UV for block ${blockId}`);
      const target = output[block.layer];
      const quads = [
        { normal: [-0.707, 0, 0.707] as const, vertices: [[0,0,0],[1,0,1],[1,1,1],[0,1,0]] as const },
        { normal: [0.707, 0, 0.707] as const, vertices: [[1,0,0],[0,0,1],[0,1,1],[1,1,0]] as const },
      ];
      for (const quad of quads) {
        const base = target.positions.length / 3;
        for (const vertex of quad.vertices) { target.positions.push(x + vertex[0], y + vertex[1], z + vertex[2]); target.normals.push(...quad.normal); }
        target.uvs.push(uv.u0,uv.v1, uv.u1,uv.v1, uv.u1,uv.v0, uv.u0,uv.v0); target.indices.push(base,base+1,base+2, base,base+2,base+3);
      }
      continue;
    }
    for (const face of FACES) {
      const neighborId = neighborAt(x + face.direction[0], y + face.direction[1], z + face.direction[2], face);
      const neighbor = catalog.blocks[neighborId];
      // Cutout cubes such as leaves need faces between adjacent blocks. Their
      // transparent texels otherwise expose a hollow canopy with no next face.
      if (neighbor?.opaque || (neighborId === blockId && block.layer === "transparent")) continue;
      const target = output[block.layer]; const base = target.positions.length / 3;
      for (const vertex of face.vertices) {
        target.positions.push(x + vertex[0], y + vertex[1], z + vertex[2]);
        target.normals.push(...face.direction);
      }
      const tile = block.tiles[face.name]; const uv = catalog.tileUvs[tile] ?? catalog.tileUvs[0];
      if (!uv) throw new Error(`Missing atlas UV for tile ${tile}`);
      target.uvs.push(uv.u0,uv.v1, uv.u1,uv.v1, uv.u1,uv.v0, uv.u0,uv.v0);
      target.indices.push(base,base+1,base+2, base,base+2,base+3);
    }
  }
  const finish = (value: ReturnType<typeof emptyLists>): MeshGeometry => ({
    positions: new Float32Array(value.positions), normals: new Float32Array(value.normals),
    uvs: new Float32Array(value.uvs), indices: new Uint32Array(value.indices),
  });
  return { opaque: finish(output.opaque), cutout: finish(output.cutout), transparent: finish(output.transparent) };
}
