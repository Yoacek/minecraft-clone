export type NamespacedId = `${string}:${string}`;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface Aabb {
  min: Vec3;
  max: Vec3;
}

export const vec3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
