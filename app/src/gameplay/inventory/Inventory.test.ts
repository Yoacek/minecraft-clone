import { describe, expect, it } from "vitest";
import { Inventory } from "./Inventory";

describe("Inventory", () => {
  it("cycles, consumes and caps registered stacks", () => { const inventory = new Inventory(); inventory.select(2); expect(inventory.selected).toBe(2); expect(inventory.consumeSelected(2)).toBe(true); expect(inventory.selectedStack()?.count).toBe(62); expect(inventory.add("core:stone", 1000, 999)).toBe(63); expect(inventory.selectedStack()?.count).toBe(999); });
});
