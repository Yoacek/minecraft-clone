import type { ColumnCoord, SectionCoord } from "./coordinates";
import { ChunkSection } from "./ChunkSection";

export class ChunkColumn {
  readonly sections = new Map<number, ChunkSection>();
  generated = false;
  epoch = 0;
  constructor(readonly coord: ColumnCoord) {}
  getSection(sectionY: number): ChunkSection | undefined { return this.sections.get(sectionY); }
  setSection(section: ChunkSection): void {
    if (section.coord.x !== this.coord.x || section.coord.z !== this.coord.z) throw new Error("Section does not belong to column");
    this.sections.set(section.coord.y, section);
  }
  ensureSection(sectionY: number): ChunkSection {
    const existing = this.sections.get(sectionY);
    if (existing) return existing;
    const coord: SectionCoord = { x: this.coord.x, y: sectionY, z: this.coord.z };
    const section = new ChunkSection(coord);
    this.sections.set(sectionY, section);
    return section;
  }
}
