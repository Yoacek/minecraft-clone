import type { Vec3 } from "../../shared/types";

export interface ScheduledUpdate { tick: number; position: Vec3 }
export class ScheduledUpdates {
  readonly #updates: ScheduledUpdate[] = [];
  schedule(currentTick: number, position: Vec3, delay: number): void { this.#updates.push({ tick: currentTick + Math.max(1, delay), position: { ...position } }); this.#updates.sort((a, b) => a.tick - b.tick); }
  takeDue(tick: number): ScheduledUpdate[] { const due: ScheduledUpdate[] = []; while (this.#updates[0] && this.#updates[0].tick <= tick) due.push(this.#updates.shift() as ScheduledUpdate); return due; }
  get size(): number { return this.#updates.length; }
}
