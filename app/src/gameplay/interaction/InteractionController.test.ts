import { describe, expect, it } from "vitest";
import { compileContent, createRegistries, registerModules } from "../../content/content";
import type { ContentModule } from "../../content/types";
import { ChunkColumn } from "../../world/chunks/ChunkColumn";
import { ChunkSection } from "../../world/chunks/ChunkSection";
import { sectionIndex } from "../../world/chunks/coordinates";
import { WorldStore } from "../../world/chunks/WorldStore";
import { Inventory } from "../inventory/Inventory";
import { PlayerController } from "../player/PlayerController";
import { InteractionController } from "./InteractionController";

const definitions: ContentModule = {
  blocks: [
    { id: "core:air", displayName: "Air", solid: false, opaque: false, breakable: false, renderLayer: "transparent" },
    { id: "core:grass", displayName: "Grass", solid: true, opaque: true, breakable: true, renderLayer: "opaque", drops: "core:grass" },
    { id: "core:dirt", displayName: "Dirt", solid: true, opaque: true, breakable: true, renderLayer: "opaque", drops: "core:dirt" },
    { id: "core:stone", displayName: "Stone", solid: true, opaque: true, breakable: true, renderLayer: "opaque", drops: "core:stone" },
    { id: "core:tall_grass", displayName: "Tall Grass", solid: false, opaque: false, breakable: true, renderLayer: "cutout", model: "cross", plant: { support: "core:grass", height: 2 } },
  ],
  items: [
    { id: "core:grass", displayName: "Grass", placeBlock: "core:grass", maxStack: 999 },
    { id: "core:dirt", displayName: "Dirt", placeBlock: "core:dirt", maxStack: 999 },
    { id: "core:stone", displayName: "Stone", placeBlock: "core:stone", maxStack: 999 },
    { id: "core:tall_grass", displayName: "Tall Grass", placeBlock: "core:tall_grass", maxStack: 999 },
  ],
};

function setup() {
  const registries = createRegistries(); registerModules(registries, [definitions]); const content = compileContent(registries); const world = new WorldStore(content);
  const column = new ChunkColumn({ x: 0, z: -1 }); column.generated = true; const section = new ChunkSection({ x: 0, y: 0, z: -1 }); section.blocks[sectionIndex(0, 1, 14)] = content.blockId("core:stone"); column.setSection(section); world.setColumn(column);
  const player = new PlayerController(world, content); player.position = { x: 0.5, y: 0, z: 0.5 }; player.previousPosition = { ...player.position }; player.yaw = Math.PI; player.pitch = 0;
  const inventory = new Inventory(); const interactions = new InteractionController(world, content, inventory, player); return { world, content, player, inventory, interactions };
}

describe("block interactions", () => {
  it("breaks the targeted block with primary action", () => { const { world, interactions } = setup(); expect(interactions.breakTarget()).toContainEqual({ x: 0, y: 1, z: -2 }); expect(world.getBlockId({ x: 0, y: 1, z: -2 })).toBe("core:air"); });
  it("places the selected block on the targeted face", () => { const { world, inventory, interactions } = setup(); inventory.select(1); expect(interactions.placeSelected()).toContainEqual({ x: 0, y: 1, z: -1 }); expect(world.getBlockId({ x: 0, y: 1, z: -1 })).toBe("core:dirt"); expect(inventory.selectedStack()?.count).toBe(63); });
  it("places both halves of a supported two-block plant", () => {
    const { world, content, player, inventory, interactions } = setup(); world.setBlock({ x: 0, y: 1, z: -2 }, "core:air"); world.setBlock({ x: 0, y: 0, z: -2 }, "core:grass"); player.pitch = 0.28; inventory.select(6);
    expect(interactions.placeSelected()).toEqual(expect.arrayContaining([{ x: 0, y: 1, z: -2 }, { x: 0, y: 2, z: -2 }])); expect(world.getBlockId({ x: 0, y: 1, z: -2 })).toBe("core:tall_grass"); expect(world.getBlockId({ x: 0, y: 2, z: -2 })).toBe("core:tall_grass"); expect(content.registries.blocks.get("core:tall_grass").solid).toBe(false);
  });
  it("breaking the upper half removes the entire plant", () => {
    const { world, player, interactions } = setup(); world.setBlock({ x: 0, y: 1, z: -2 }, "core:tall_grass"); world.setBlock({ x: 0, y: 2, z: -2 }, "core:tall_grass"); player.position.y = 1; player.pitch = 0;
    expect(interactions.breakTarget()).toEqual(expect.arrayContaining([{ x: 0, y: 1, z: -2 }, { x: 0, y: 2, z: -2 }])); expect(world.getBlockId({ x: 0, y: 1, z: -2 })).toBe("core:air"); expect(world.getBlockId({ x: 0, y: 2, z: -2 })).toBe("core:air");
  });
  it("removes a plant when its grass support is broken", () => {
    const { world, player, interactions } = setup(); world.setBlock({ x: 0, y: 0, z: -2 }, "core:grass"); world.setBlock({ x: 0, y: 1, z: -2 }, "core:tall_grass"); world.setBlock({ x: 0, y: 2, z: -2 }, "core:tall_grass"); player.pitch = 0.55;
    expect(interactions.breakTarget()).toContainEqual({ x: 0, y: 0, z: -2 }); expect(world.getBlockId({ x: 0, y: 1, z: -2 })).toBe("core:air"); expect(world.getBlockId({ x: 0, y: 2, z: -2 })).toBe("core:air");
  });
});
