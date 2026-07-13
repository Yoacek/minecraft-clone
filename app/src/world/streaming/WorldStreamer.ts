import type { Renderer } from "../../engine/rendering/Renderer";
import type { WorkerPool } from "../../engine/platform/WorkerPool";
import type { WorldConfig } from "../../shared/config";
import { ChunkColumn } from "../chunks/ChunkColumn";
import { ChunkSection } from "../chunks/ChunkSection";
import { blockToSection, sectionKey, type ColumnCoord, type SectionCoord } from "../chunks/coordinates";
import type { WorldStore } from "../chunks/WorldStore";
import type { GenerationCatalog } from "../generation/generateColumn";
import type { MeshingCatalog, NeighborBorders } from "../meshing/meshSection";
import type { GenerateTask, MeshTask, WorkerResult } from "../workers/protocol";
import type { Vec3 } from "../../shared/types";

const directions = [
  { face: "west", dx: -1, dy: 0, dz: 0 }, { face: "east", dx: 1, dy: 0, dz: 0 },
  { face: "bottom", dx: 0, dy: -1, dz: 0 }, { face: "top", dx: 0, dy: 1, dz: 0 },
  { face: "north", dx: 0, dy: 0, dz: -1 }, { face: "south", dx: 0, dy: 0, dz: 1 },
] as const;

function extractFacingBorder(section: ChunkSection, face: typeof directions[number]["face"]): Uint16Array {
  const result = new Uint16Array(256); const blocks = section.blocks;
  for (let a = 0; a < 16; a++) for (let b = 0; b < 16; b++) {
    let x = a, y = b, z = 0, index = b * 16 + a;
    if (face === "west") { x = 15; y = a; z = b; index = a * 16 + b; }
    else if (face === "east") { x = 0; y = a; z = b; index = a * 16 + b; }
    else if (face === "bottom") { x = a; y = 15; z = b; index = b * 16 + a; }
    else if (face === "top") { x = a; y = 0; z = b; index = b * 16 + a; }
    else if (face === "north") { x = a; y = b; z = 15; }
    else if (face === "south") { x = a; y = b; z = 0; }
    result[index] = blocks[y * 256 + z * 16 + x] ?? 0;
  }
  return result;
}

export class WorldStreamer {
  #jobId = 1; #epoch = 1;
  readonly #meshRevisions = new Map<string, number>();
  constructor(readonly store: WorldStore, readonly workers: WorkerPool, readonly renderer: Renderer, readonly config: WorldConfig, readonly generationCatalog: GenerationCatalog, readonly meshingCatalog: MeshingCatalog) {}
  update(playerColumn: ColumnCoord): void {
    const desired: Array<{ coord: ColumnCoord; distance: number }> = [];
    for (let dz = -this.config.renderDistance; dz <= this.config.renderDistance; dz++) for (let dx = -this.config.renderDistance; dx <= this.config.renderDistance; dx++) {
      const distance = Math.hypot(dx, dz); if (distance <= this.config.renderDistance + 0.25) desired.push({ coord: { x: playerColumn.x + dx, z: playerColumn.z + dz }, distance });
    }
    desired.sort((a, b) => a.distance - b.distance);
    for (const { coord } of desired) if (!this.store.getColumn(coord)) this.#requestColumn(coord);
    const unloadDistance = this.config.renderDistance + 2;
    for (const column of [...this.store.columns.values()]) if (Math.hypot(column.coord.x - playerColumn.x, column.coord.z - playerColumn.z) > unloadDistance) this.#unload(column.coord);
  }
  blockChanged(position: Vec3): void {
    const { section, local } = blockToSection(position); this.requestMesh(section);
    if (local.x === 0) this.requestMesh({ ...section, x: section.x - 1 }); if (local.x === 15) this.requestMesh({ ...section, x: section.x + 1 });
    if (local.y === 0) this.requestMesh({ ...section, y: section.y - 1 }); if (local.y === 15) this.requestMesh({ ...section, y: section.y + 1 });
    if (local.z === 0) this.requestMesh({ ...section, z: section.z - 1 }); if (local.z === 15) this.requestMesh({ ...section, z: section.z + 1 });
  }
  requestMesh(coord: SectionCoord): void {
    const section = this.store.getSection(coord); if (!section) { this.renderer.removeSection(coord); return; }
    const column = this.store.getColumn(coord); if (!column?.generated) return;
    const neighbors: NeighborBorders = {}; const transfers: Transferable[] = [];
    for (const direction of directions) {
      const neighbor = this.store.getSection({ x: coord.x + direction.dx, y: coord.y + direction.dy, z: coord.z + direction.dz });
      if (neighbor) { const border = extractFacingBorder(neighbor, direction.face); neighbors[direction.face] = border; transfers.push(border.buffer as ArrayBuffer); }
    }
    const center = section.blocks.slice(); transfers.push(center.buffer as ArrayBuffer);
    const key = sectionKey(coord); const revision = (this.#meshRevisions.get(key) ?? 0) + 1; this.#meshRevisions.set(key, revision);
    const task: MeshTask = { kind: "mesh", jobId: this.#jobId++, epoch: column.epoch, coord, version: revision, blocks: center, neighbors, catalog: this.meshingCatalog };
    void this.workers.run(task, transfers).then((result) => this.#acceptMesh(result)).catch(() => undefined);
  }
  get loadedColumns(): number { return [...this.store.columns.values()].filter((column) => column.generated).length; }
  get loadedSections(): number { return [...this.store.columns.values()].reduce((sum, column) => sum + column.sections.size, 0); }
  #requestColumn(coord: ColumnCoord): void {
    const column = new ChunkColumn(coord); column.epoch = this.#epoch++; this.store.setColumn(column);
    const task: GenerateTask = { kind: "generate", jobId: this.#jobId++, epoch: column.epoch, coord, seed: this.config.seed, minBlockY: this.config.minBlockY, maxBlockY: this.config.maxBlockY, catalog: this.generationCatalog };
    void this.workers.run(task).then((result) => this.#acceptGeneration(result)).catch(() => undefined);
  }
  #acceptGeneration(result: WorkerResult): void {
    if (result.kind !== "generated") return;
    const column = this.store.getColumn(result.coord); if (!column || column.epoch !== result.epoch) return;
    for (const generated of result.sections) { const section = new ChunkSection(generated.coord, generated.blocks); this.store.applyEdits(section); column.setSection(section); }
    column.generated = true;
    for (const section of column.sections.values()) this.requestMesh(section.coord);
    for (const offset of [{x:-1,z:0},{x:1,z:0},{x:0,z:-1},{x:0,z:1}]) {
      const neighbor = this.store.getColumn({ x: column.coord.x + offset.x, z: column.coord.z + offset.z });
      if (neighbor?.generated) for (const section of neighbor.sections.values()) this.requestMesh(section.coord);
    }
  }
  #acceptMesh(result: WorkerResult): void {
    if (result.kind !== "meshed") return;
    const column = this.store.getColumn(result.coord); if (!column || column.epoch !== result.epoch || this.#meshRevisions.get(sectionKey(result.coord)) !== result.version) return;
    for (const layer of ["opaque", "cutout", "transparent"] as const) this.renderer.upsertSection(result.coord, layer, result.layers[layer]);
  }
  #unload(coord: ColumnCoord): void {
    const column = this.store.unloadColumn(coord); if (!column) return;
    this.renderer.removeColumn(coord);
    this.workers.cancelQueued((task) => task.coord.x === coord.x && task.coord.z === coord.z);
    for (const offset of [{x:-1,z:0},{x:1,z:0},{x:0,z:-1},{x:0,z:1}]) {
      const neighbor = this.store.getColumn({ x: coord.x + offset.x, z: coord.z + offset.z });
      if (neighbor?.generated) for (const section of neighbor.sections.values()) this.requestMesh(section.coord);
    }
  }
}
