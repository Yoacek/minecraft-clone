import { describe, expect, it } from "vitest";
import { createRegistries, registerModules } from "../content";
import { validateContent } from "./validateContent";
import terrain from "../definitions/core/terrain.content";
import geology from "../definitions/core/geology.content";

describe("content validation", () => {
  it("aggregates invalid references and texture failures", async () => {
    const registries = createRegistries(); registerModules(registries, [{
      blocks: [
        { id: "core:air", displayName: "Air", solid: false, opaque: false, breakable: false, renderLayer: "transparent" },
        { id: "core:bad", displayName: "Bad", solid: true, opaque: true, breakable: true, renderLayer: "opaque", drops: "core:missing" },
      ],
      items: [{ id: "core:item", displayName: "Item", maxStack: 0, placeBlock: "core:missing" }],
    }]);
    await expect(validateContent(registries, async () => { throw new Error("missing.png"); })).rejects.toThrow(/cube blocks require face textures[\s\S]*missing drop item[\s\S]*invalid maxStack[\s\S]*missing place block/);
  });
  it("accepts the core surface and volumetric cave-biome content", async () => {
    const registries = createRegistries(); registerModules(registries, [terrain, geology]); await expect(validateContent(registries)).resolves.toBeUndefined();
  });
});
