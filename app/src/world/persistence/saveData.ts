import type { NamespacedId, Vec3 } from "../../shared/types";
import type { SectionCoord } from "../chunks/coordinates";

export interface SectionEditRecordV1 { section: SectionCoord; changes: Array<{ index: number; id: NamespacedId }> }
export interface SaveGameV1 {
  version: 1; generationVersion: 1; seed: string; player: { position: Vec3; yaw: number; pitch: number };
  inventory: Array<{ id: NamespacedId; count: number }>; edits: SectionEditRecordV1[];
}
export type SaveGame = SaveGameV1;
export interface SaveRepository { load(): Promise<SaveGame | undefined>; save(data: SaveGame): Promise<void> }
export class MemorySaveRepository implements SaveRepository { #data: SaveGame | undefined; async load(): Promise<SaveGame | undefined> { return this.#data; } async save(data: SaveGame): Promise<void> { this.#data = data; } }
