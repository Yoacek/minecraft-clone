import { describe, expect, it } from "vitest";
import { compileRuntimeIds, Registry } from "./Registry";
import type { NamespacedId } from "../../shared/types";

describe("Registry", () => {
  it("registers, looks up and freezes namespaced entries", () => {
    const registry = new Registry<{ id: NamespacedId; value: number }>("test");
    registry.register({ id: "core:zeta", value: 2 }); registry.register({ id: "core:air", value: 0 }); registry.freeze();
    expect(registry.get("core:zeta").value).toBe(2); expect(() => registry.register({ id: "core:nope", value: 1 })).toThrow("frozen");
  });
  it("rejects malformed and duplicate IDs", () => {
    const registry = new Registry<{ id: NamespacedId }>("test"); registry.register({ id: "core:stone" });
    expect(() => registry.register({ id: "core:stone" })).toThrow("Duplicate");
    expect(() => registry.register({ id: "Not Valid" as NamespacedId })).toThrow("Invalid");
  });
  it("compiles deterministic numeric IDs with air first", () => {
    const a = new Registry<{ id: NamespacedId }>("block"); a.register({ id: "core:stone" }); a.register({ id: "core:air" });
    expect(compileRuntimeIds(a, "core:air").runtimeToId).toEqual(["core:air", "core:stone"]);
  });
});
