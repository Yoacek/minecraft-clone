import type { NamespacedId, Vec3 } from "../../shared/types";
import type { RuntimeContent } from "../../content/content";
import { blockToSection, columnKey, sectionIndex, sectionKey, type ColumnCoord, type SectionCoord } from "./coordinates";
import { ChunkColumn } from "./ChunkColumn";
import type { ChunkSection } from "./ChunkSection";

export interface BlockEdit { index: number; id: NamespacedId }

export class WorldStore {
  readonly columns = new Map<string, ChunkColumn>();
  readonly edits = new Map<string, Map<number, NamespacedId>>();
  constructor(readonly content: RuntimeContent) {}
  getColumn(coord: ColumnCoord): ChunkColumn | undefined { return this.columns.get(columnKey(coord)); }
  setColumn(column: ChunkColumn): void { this.columns.set(columnKey(column.coord), column); }
  unloadColumn(coord: ColumnCoord): ChunkColumn | undefined {
    const key = columnKey(coord); const column = this.columns.get(key); this.columns.delete(key); return column;
  }
  getSection(coord: SectionCoord): ChunkSection | undefined { return this.getColumn(coord)?.getSection(coord.y); }
  isColumnLoaded(coord: ColumnCoord): boolean { return this.getColumn(coord)?.generated === true; }
  getRuntimeBlock(position: Vec3): number | undefined {
    const { section, local } = blockToSection(position);
    const column = this.getColumn(section);
    if (!column?.generated) return undefined;
    return column.getSection(section.y)?.get(sectionIndex(local.x, local.y, local.z)) ?? 0;
  }
  getBlockId(position: Vec3): NamespacedId | undefined {
    const runtime = this.getRuntimeBlock(position);
    return runtime === undefined ? undefined : (this.content.blockIds.runtimeToId[runtime] ?? "core:air");
  }
  setBlock(position: Vec3, id: NamespacedId): { changed: boolean; section: SectionCoord; index: number } {
    const mapped = blockToSection(position);
    const column = this.getColumn(mapped.section);
    if (!column?.generated) return { changed: false, section: mapped.section, index: 0 };
    const index = sectionIndex(mapped.local.x, mapped.local.y, mapped.local.z);
    const changed = column.ensureSection(mapped.section.y).set(index, this.content.blockId(id));
    if (changed) {
      const key = sectionKey(mapped.section);
      const edits = this.edits.get(key) ?? new Map<number, NamespacedId>();
      edits.set(index, id); this.edits.set(key, edits);
    }
    return { changed, section: mapped.section, index };
  }
  applyEdits(section: ChunkSection): void {
    for (const [index, id] of this.edits.get(sectionKey(section.coord)) ?? []) section.set(index, this.content.blockId(id));
  }
}
