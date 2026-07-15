import { describe, expect, it } from "vitest";
import { compileContent, createRegistries, registerModules } from "../../content/content";
import terrain from "../../content/definitions/core/terrain.content";
import geology from "../../content/definitions/core/geology.content";
import { createGenerationCatalog } from "./catalog";
import { generateColumn } from "./generateColumn";

describe("core cave and geology content", () => {
  it("generates underground air and every registered stone family", () => {
    const registries = createRegistries(); registerModules(registries, [terrain, geology]); const content = compileContent(registries); const catalog = createGenerationCatalog(content);
    const rockIds = ["core:granite", "core:andesite", "core:diorite", "core:limestone", "core:marble", "core:slate"] as const; const rocks = rockIds.map((id) => content.blockId(id));
    const found = new Set<number>(); let undergroundAir = 0;
    for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) for (const section of generateColumn("core-geology", { x, z }, 0, 127, catalog)) {
      for (let index = 0; index < section.blocks.length; index++) { const y = section.coord.y * 16 + Math.floor(index / 256); const block = section.blocks[index] ?? catalog.air; if (rocks.includes(block)) found.add(block); if (y > 2 && y < 45 && block === catalog.air) undergroundAir++; }
    }
    expect(found).toEqual(new Set(rocks)); expect(undergroundAir).toBeGreaterThan(0); expect(catalog.caveBiomes?.[0]?.carvers.map((carver) => carver.kind)).toEqual(["spaghetti", "open", "classic"]);
  });
});
