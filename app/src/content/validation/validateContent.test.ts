import { describe, expect, it } from "vitest";
import { createRegistries, registerModules } from "../content";
import { validateContent } from "./validateContent";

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
});
