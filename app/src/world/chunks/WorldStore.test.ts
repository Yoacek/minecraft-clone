import { describe, expect, it } from "vitest";
import { compileContent, createRegistries, registerModules } from "../../content/content";
import type { ContentModule } from "../../content/types";
import { ChunkColumn } from "./ChunkColumn";
import { ChunkSection } from "./ChunkSection";
import { sectionIndex } from "./coordinates";
import { WorldStore } from "./WorldStore";

const contentModule: ContentModule = { blocks: [
  { id: "core:air", displayName: "Air", solid: false, opaque: false, breakable: false, renderLayer: "transparent" },
  { id: "core:stone", displayName: "Stone", solid: true, opaque: true, breakable: true, renderLayer: "opaque" },
] };

const makeStore = (): WorldStore => { const registries = createRegistries(); registerModules(registries, [contentModule]); return new WorldStore(compileContent(registries)); };

describe("WorldStore", () => {
  it("distinguishes unknown columns from omitted air sections", () => { const store = makeStore(); expect(store.getRuntimeBlock({ x: 0, y: 20, z: 0 })).toBeUndefined(); const column = new ChunkColumn({ x: 0, z: 0 }); column.generated = true; store.setColumn(column); expect(store.getRuntimeBlock({ x: 0, y: 20, z: 0 })).toBe(0); });
  it("reapplies session edits after unload and regeneration", () => {
    const store = makeStore(); const first = new ChunkColumn({ x: 0, z: 0 }); first.generated = true; first.setSection(new ChunkSection({ x: 0, y: 0, z: 0 })); store.setColumn(first);
    expect(store.setBlock({ x: 2, y: 3, z: 4 }, "core:stone").changed).toBe(true); store.unloadColumn({ x: 0, z: 0 });
    const replacement = new ChunkSection({ x: 0, y: 0, z: 0 }); store.applyEdits(replacement); expect(replacement.get(sectionIndex(2, 3, 4))).toBe(1);
  });
});
