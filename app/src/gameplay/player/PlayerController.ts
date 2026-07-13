import type { InputFrame } from "../../engine/input/InputManager";
import type { Aabb, Vec3 } from "../../shared/types";
import type { RuntimeContent } from "../../content/content";
import type { WorldStore } from "../../world/chunks/WorldStore";

const PLAYER_WIDTH = 0.6; const PLAYER_HEIGHT = 1.8;

export class PlayerController {
  position: Vec3 = { x: 8, y: 90, z: 8 };
  previousPosition: Vec3 = { ...this.position };
  velocity: Vec3 = { x: 0, y: 0, z: 0 };
  yaw = Math.PI; pitch = 0; grounded = false;
  constructor(readonly world: WorldStore, readonly content: RuntimeContent) {}
  get eyePosition(): Vec3 { return { x: this.position.x, y: this.position.y + 1.62, z: this.position.z }; }
  get aabb(): Aabb { return { min: { x: this.position.x - PLAYER_WIDTH / 2, y: this.position.y, z: this.position.z - PLAYER_WIDTH / 2 }, max: { x: this.position.x + PLAYER_WIDTH / 2, y: this.position.y + PLAYER_HEIGHT, z: this.position.z + PLAYER_WIDTH / 2 } }; }
  updateLook(x: number, y: number): void { this.yaw += x * 0.0022; this.pitch = Math.max(-1.54, Math.min(1.54, this.pitch + y * 0.0022)); }
  tick(input: InputFrame, dt = 0.05): void {
    this.previousPosition = { ...this.position };
    const magnitude = Math.hypot(input.forward, input.right) || 1; const forward = input.forward / magnitude; const right = input.right / magnitude;
    const speed = 5.2; this.velocity.x = (Math.sin(this.yaw) * forward + Math.cos(this.yaw) * right) * speed; this.velocity.z = (Math.cos(this.yaw) * forward - Math.sin(this.yaw) * right) * speed;
    if (input.jump && this.grounded) { this.velocity.y = 8.5; this.grounded = false; }
    this.velocity.y = Math.max(-32, this.velocity.y - 28 * dt);
    this.#moveAxis("x", this.velocity.x * dt); const collidedY = this.#moveAxis("y", this.velocity.y * dt); this.#moveAxis("z", this.velocity.z * dt);
    if (collidedY) { this.grounded = this.velocity.y < 0; this.velocity.y = 0; } else this.grounded = false;
    if (this.position.y < -16) { this.position = { x: 8, y: 90, z: 8 }; this.velocity = { x: 0, y: 0, z: 0 }; }
  }
  interpolated(alpha: number): Vec3 { return { x: this.previousPosition.x + (this.position.x - this.previousPosition.x) * alpha, y: this.previousPosition.y + (this.position.y - this.previousPosition.y) * alpha + 1.62, z: this.previousPosition.z + (this.position.z - this.previousPosition.z) * alpha } }
  #moveAxis(axis: keyof Vec3, amount: number): boolean {
    let remaining = amount; let collided = false;
    while (Math.abs(remaining) > 1e-6) {
      const step = Math.sign(remaining) * Math.min(0.1, Math.abs(remaining)); const candidate = { ...this.position, [axis]: this.position[axis] + step };
      if (this.#collides(candidate)) { collided = true; break; }
      this.position = candidate; remaining -= step;
    }
    return collided;
  }
  #collides(position: Vec3): boolean {
    const min = { x: position.x - 0.3, y: position.y, z: position.z - 0.3 }; const max = { x: position.x + 0.3, y: position.y + 1.8, z: position.z + 0.3 };
    for (let y = Math.floor(min.y + 1e-6); y <= Math.floor(max.y - 1e-6); y++) for (let z = Math.floor(min.z + 1e-6); z <= Math.floor(max.z - 1e-6); z++) for (let x = Math.floor(min.x + 1e-6); x <= Math.floor(max.x - 1e-6); x++) {
      const runtime = this.world.getRuntimeBlock({ x, y, z }); if (runtime === undefined || this.content.blockByRuntime(runtime).solid) return true;
    }
    return false;
  }
}
