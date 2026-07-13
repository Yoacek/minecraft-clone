import type { NamespacedId, Vec3 } from "../../shared/types";

export interface VoxelHit { block: Vec3; adjacent: Vec3; id: NamespacedId; distance: number }

export function raycastVoxels(origin: Vec3, direction: Vec3, getBlock: (position: Vec3) => NamespacedId | undefined, maxDistance = 6): VoxelHit | undefined {
  const length = Math.hypot(direction.x, direction.y, direction.z); if (length === 0) return undefined;
  const ray = { x: direction.x / length, y: direction.y / length, z: direction.z / length };
  const cell = { x: Math.floor(origin.x), y: Math.floor(origin.y), z: Math.floor(origin.z) }; const previous = { ...cell };
  const step = { x: Math.sign(ray.x), y: Math.sign(ray.y), z: Math.sign(ray.z) };
  const delta = { x: ray.x === 0 ? Infinity : Math.abs(1 / ray.x), y: ray.y === 0 ? Infinity : Math.abs(1 / ray.y), z: ray.z === 0 ? Infinity : Math.abs(1 / ray.z) };
  const side = {
    x: ray.x < 0 ? (origin.x - cell.x) * delta.x : (cell.x + 1 - origin.x) * delta.x,
    y: ray.y < 0 ? (origin.y - cell.y) * delta.y : (cell.y + 1 - origin.y) * delta.y,
    z: ray.z < 0 ? (origin.z - cell.z) * delta.z : (cell.z + 1 - origin.z) * delta.z,
  };
  let distance = 0;
  while (distance <= maxDistance) {
    const id = getBlock(cell); if (id && id !== "core:air") return { block: { ...cell }, adjacent: { ...previous }, id, distance };
    previous.x = cell.x; previous.y = cell.y; previous.z = cell.z;
    if (side.x <= side.y && side.x <= side.z) { distance = side.x; side.x += delta.x; cell.x += step.x; }
    else if (side.y <= side.z) { distance = side.y; side.y += delta.y; cell.y += step.y; }
    else { distance = side.z; side.z += delta.z; cell.z += step.z; }
  }
  return undefined;
}

export function lookDirection(yaw: number, pitch: number): Vec3 { const cosPitch = Math.cos(pitch); return { x: Math.sin(yaw) * cosPitch, y: -Math.sin(pitch), z: Math.cos(yaw) * cosPitch }; }
