import type { NamespacedId } from "../../shared/types";

export interface ItemStack { id: NamespacedId; count: number }

export class Inventory {
  readonly slots: Array<ItemStack | undefined> = [
    { id: "core:grass", count: 64 }, { id: "core:dirt", count: 64 }, { id: "core:stone", count: 64 },
    { id: "core:oak_log", count: 64 }, { id: "core:oak_leaves", count: 64 }, { id: "core:short_grass", count: 64 }, { id: "core:tall_grass", count: 64 },
    { id: "core:granite", count: 64 }, { id: "core:andesite", count: 64 },
  ];
  selected = 0;
  select(index: number): void { this.selected = ((index % this.slots.length) + this.slots.length) % this.slots.length; }
  cycle(delta: number): void { if (delta) this.select(this.selected + Math.sign(delta)); }
  selectedStack(): ItemStack | undefined { return this.slots[this.selected]; }
  add(id: NamespacedId, amount = 1, maxStack = 999): number {
    let stack = this.slots.find((candidate) => candidate?.id === id);
    if (!stack) { const empty = this.slots.findIndex((candidate) => candidate === undefined); if (empty < 0) return amount; stack = { id, count: 0 }; this.slots[empty] = stack; }
    const accepted = Math.min(amount, maxStack - stack.count); stack.count += accepted; return amount - accepted;
  }
  consumeSelected(amount = 1): boolean { const stack = this.selectedStack(); if (!stack || stack.count < amount) return false; stack.count -= amount; return true; }
}
