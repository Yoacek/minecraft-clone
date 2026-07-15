import { describe, expect, it, vi } from "vitest";
import { configureOutlineOverlay, renderEngineFrame, type FrameEngine } from "./Renderer";

describe("renderEngineFrame", () => {
  it("begins, renders, and submits every manually scheduled frame", () => {
    const calls: string[] = [];
    const engine: FrameEngine = { beginFrame: () => calls.push("begin"), endFrame: () => calls.push("end") };
    renderEngineFrame(engine, () => calls.push("render"));
    expect(calls).toEqual(["begin", "render", "end"]);
  });

  it("ends the frame when scene rendering throws", () => {
    const engine: FrameEngine = { beginFrame: vi.fn(), endFrame: vi.fn() };
    expect(() => renderEngineFrame(engine, () => { throw new Error("render failed"); })).toThrow("render failed");
    expect(engine.endFrame).toHaveBeenCalledOnce();
  });
});

describe("block outline overlay", () => {
  it("renders after a depth clear so adjacent blocks cannot hide its edges", () => {
    const scene = { setRenderingAutoClearDepthStencil: vi.fn() }; const target = { renderingGroupId: 0 };
    configureOutlineOverlay(scene, target); expect(target.renderingGroupId).toBe(1); expect(scene.setRenderingAutoClearDepthStencil).toHaveBeenCalledWith(1, true, true, true);
  });
});
