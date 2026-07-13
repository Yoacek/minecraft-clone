import { describe, expect, it } from "vitest";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import "@babylonjs/core/Engines/WebGPU/Extensions/engine.dynamicTexture";
import { createAtlasLayout } from "./TextureAtlas";

describe("WebGPU texture atlas prerequisites", () => {
  it("registers Babylon's dynamic texture methods on WebGPUEngine", () => {
    expect(typeof WebGPUEngine.prototype.createDynamicTexture).toBe("function");
    expect(typeof WebGPUEngine.prototype.updateDynamicTexture).toBe("function");
  });
  it("reserves duplicated-pixel gutters and inset UVs between atlas tiles", () => {
    const layout = createAtlasLayout(4); expect(layout.pixelSize).toBe(36); expect(layout.tileUvs).toHaveLength(4);
    expect(layout.tileUvs[0]).toEqual({ u0: 1 / 36, v0: 1 / 36, u1: 17 / 36, v1: 17 / 36 });
    expect(layout.tileUvs[1]!.u0).toBe(19 / 36); expect(layout.tileUvs[0]!.u1).toBeLessThan(layout.tileUvs[1]!.u0);
  });
});
