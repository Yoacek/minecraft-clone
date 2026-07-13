import type { RenderLayer } from "../../content/types";
import type { ColumnCoord, SectionCoord } from "../chunks/coordinates";
import type { GenerationCatalog, GeneratedSection } from "../generation/generateColumn";
import type { LayerGeometry, MeshingCatalog, NeighborBorders } from "../meshing/meshSection";

export interface GenerateTask { kind: "generate"; jobId: number; epoch: number; coord: ColumnCoord; seed: string; minBlockY: number; maxBlockY: number; catalog: GenerationCatalog }
export interface MeshTask { kind: "mesh"; jobId: number; epoch: number; coord: SectionCoord; version: number; blocks: Uint16Array; neighbors: NeighborBorders; catalog: MeshingCatalog }
export type WorkerTask = GenerateTask | MeshTask;
export interface GenerateResult { kind: "generated"; jobId: number; epoch: number; coord: ColumnCoord; sections: GeneratedSection[] }
export interface MeshResult { kind: "meshed"; jobId: number; epoch: number; coord: SectionCoord; version: number; layers: Record<RenderLayer, LayerGeometry[RenderLayer]> }
export interface WorkerFailure { kind: "failed"; jobId: number; message: string }
export type WorkerResult = GenerateResult | MeshResult | WorkerFailure;
