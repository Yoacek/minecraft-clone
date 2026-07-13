import { SECTION_VOLUME } from "../../shared/config";
import type { SectionCoord } from "./coordinates";

export class ChunkSection {
  version = 0;
  constructor(readonly coord: SectionCoord, readonly blocks: Uint16Array<ArrayBufferLike> = new Uint16Array(SECTION_VOLUME)) {
    if (blocks.length !== SECTION_VOLUME) throw new Error(`Section must contain ${SECTION_VOLUME} blocks`);
  }
  get(index: number): number { return this.blocks[index] ?? 0; }
  set(index: number, value: number): boolean {
    if (this.blocks[index] === value) return false;
    this.blocks[index] = value;
    this.version++;
    return true;
  }
  get empty(): boolean { return !this.blocks.some((value) => value !== 0); }
}
