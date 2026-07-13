import type { RuntimeContent } from "../../content/content";
import type { BlockDefinition } from "../../content/types";
import type { NamespacedId, Vec3 } from "../../shared/types";
import type { WorldStore } from "../../world/chunks/WorldStore";
import type { Inventory } from "../inventory/Inventory";
import type { PlayerController } from "../player/PlayerController";
import { lookDirection, raycastVoxels, type VoxelHit } from "./raycast";

const offsets = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]] as const;
const samePosition = (a: Vec3, b: Vec3): boolean => a.x === b.x && a.y === b.y && a.z === b.z;

export class InteractionController {
  currentHit: VoxelHit | undefined;
  constructor(readonly world: WorldStore, readonly content: RuntimeContent, readonly inventory: Inventory, readonly player: PlayerController) {}
  updateTarget(): VoxelHit | undefined { this.currentHit = raycastVoxels(this.player.eyePosition, lookDirection(this.player.yaw, this.player.pitch), (position) => this.world.getBlockId(position), 6); return this.currentHit; }

  breakTarget(): Vec3[] {
    const hit = this.updateTarget(); if (!hit) return []; const definition = this.content.registries.blocks.get(hit.id); if (!definition.breakable) return [];
    const changed: Vec3[] = []; const members = this.#plantMembers(hit.block, hit.id, definition);
    for (const position of members) this.#set(position, "core:air", changed);
    if (changed.length === 0) return [];
    const drops = definition.getDrops ? definition.getDrops(this.#context(hit.block, changed)) : definition.drops ? [definition.drops] : [];
    for (const id of drops) this.inventory.add(id, 1, this.content.registries.items.get(id).maxStack);
    definition.onBreak?.(this.#context(hit.block, changed)); this.#settleNeighbors(changed); return changed;
  }

  placeSelected(): Vec3[] {
    const hit = this.updateTarget(); const stack = this.inventory.selectedStack(); if (!hit || !stack) return [];
    const item = this.content.registries.items.get(stack.id); const interacted = this.content.registries.blocks.get(hit.id);
    const changed: Vec3[] = []; if (interacted.onInteract) { interacted.onInteract(this.#context(hit.block, changed)); return changed; }
    if (!item.placeBlock || stack.count <= 0) return [];
    const definition = this.content.registries.blocks.get(item.placeBlock); const height = definition.plant?.height ?? 1;
    if (definition.plant) {
      const below = { x: hit.adjacent.x, y: hit.adjacent.y - 1, z: hit.adjacent.z };
      if (this.world.getBlockId(below) !== definition.plant.support) return [];
    }
    const positions = Array.from({ length: height }, (_, y) => ({ x: hit.adjacent.x, y: hit.adjacent.y + y, z: hit.adjacent.z }));
    if (positions.some((position) => this.world.getBlockId(position) !== "core:air" || this.#intersectsPlayer(position))) return [];
    for (const position of positions) this.#set(position, item.placeBlock, changed);
    if (changed.length === 0) return [];
    this.inventory.consumeSelected(); definition.onPlace?.(this.#context(hit.adjacent, changed)); this.#settleNeighbors(changed); return changed;
  }

  #plantMembers(position: Vec3, id: NamespacedId, definition: BlockDefinition): Vec3[] {
    if (!definition.plant || definition.plant.height === 1) return [position];
    const below = { x: position.x, y: position.y - 1, z: position.z }; const bottom = this.world.getBlockId(below) === id ? below : position;
    return [bottom, { x: bottom.x, y: bottom.y + 1, z: bottom.z }].filter((candidate) => this.world.getBlockId(candidate) === id);
  }
  #enforcePlant(position: Vec3, id: NamespacedId, definition: BlockDefinition, changed: Vec3[]): void {
    const plant = definition.plant; if (!plant) return;
    const below = { x: position.x, y: position.y - 1, z: position.z }; const bottom = plant.height === 2 && this.world.getBlockId(below) === id ? below : position;
    const members = Array.from({ length: plant.height }, (_, y) => ({ x: bottom.x, y: bottom.y + y, z: bottom.z }));
    const support = { x: bottom.x, y: bottom.y - 1, z: bottom.z }; const valid = this.world.getBlockId(support) === plant.support && members.every((member) => this.world.getBlockId(member) === id);
    if (!valid) for (const member of members) if (this.world.getBlockId(member) === id) this.#set(member, "core:air", changed);
  }
  #settleNeighbors(changed: Vec3[]): void {
    for (let cursor = 0; cursor < changed.length && cursor < 64; cursor++) {
      const position = changed[cursor] as Vec3;
      for (const [x, y, z] of offsets) {
        const target = { x: position.x + x, y: position.y + y, z: position.z + z }; const id = this.world.getBlockId(target);
        if (!id || id === "core:air") continue; const definition = this.content.registries.blocks.get(id);
        this.#enforcePlant(target, id, definition, changed); definition.onNeighborChanged?.(this.#context(target, changed));
      }
    }
  }
  #set(position: Vec3, id: NamespacedId, changed: Vec3[]): boolean {
    const didChange = this.world.setBlock(position, id).changed; if (didChange && !changed.some((entry) => samePosition(entry, position))) changed.push({ ...position }); return didChange;
  }
  #intersectsPlayer(block: Vec3): boolean { const box = this.player.aabb; return box.max.x > block.x && box.min.x < block.x + 1 && box.max.y > block.y && box.min.y < block.y + 1 && box.max.z > block.z && box.min.z < block.z + 1; }
  #context(position: Vec3, changed: Vec3[]) { return { position, getBlock: (target: Vec3) => this.world.getBlockId(target) ?? "core:air" as const, setBlock: (target: Vec3, id: NamespacedId) => this.#set(target, id, changed), scheduleTick: (_target: Vec3, _delayTicks: number) => undefined }; }
}
