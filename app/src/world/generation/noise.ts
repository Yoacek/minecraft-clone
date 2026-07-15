export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index++) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function hash2(seed: number, x: number, z: number): number {
  let hash = seed ^ Math.imul(x, 0x1f123bb5) ^ Math.imul(z, 0x5f356495);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return (hash ^ (hash >>> 16)) >>> 0;
}

function hash3(seed: number, x: number, y: number, z: number): number {
  let hash = seed ^ Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x6c8e9cf5) ^ Math.imul(z, 0x5f356495);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b); hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  return (hash ^ (hash >>> 16)) >>> 0;
}

export const coordinateHash = (seed: number, x: number, z: number, salt = 0): number => hash2(seed ^ salt, x, z);
export const coordinateRandom = (seed: number, x: number, z: number, salt = 0): number => coordinateHash(seed, x, z, salt) / 0xffff_ffff;

const smooth = (value: number): number => value * value * (3 - 2 * value);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function valueNoise2(seed: number, x: number, z: number): number {
  const x0 = Math.floor(x); const z0 = Math.floor(z);
  const tx = smooth(x - x0); const tz = smooth(z - z0);
  const sample = (sx: number, sz: number): number => hash2(seed, sx, sz) / 0xffff_ffff * 2 - 1;
  return lerp(lerp(sample(x0, z0), sample(x0 + 1, z0), tx), lerp(sample(x0, z0 + 1), sample(x0 + 1, z0 + 1), tx), tz);
}

export function valueNoise3(seed: number, x: number, y: number, z: number): number {
  const x0 = Math.floor(x); const y0 = Math.floor(y); const z0 = Math.floor(z);
  const tx = smooth(x - x0); const ty = smooth(y - y0); const tz = smooth(z - z0);
  const sample = (sx: number, sy: number, sz: number): number => hash3(seed, sx, sy, sz) / 0xffff_ffff * 2 - 1;
  const bottom = lerp(lerp(sample(x0, y0, z0), sample(x0 + 1, y0, z0), tx), lerp(sample(x0, y0, z0 + 1), sample(x0 + 1, y0, z0 + 1), tx), tz);
  const top = lerp(lerp(sample(x0, y0 + 1, z0), sample(x0 + 1, y0 + 1, z0), tx), lerp(sample(x0, y0 + 1, z0 + 1), sample(x0 + 1, y0 + 1, z0 + 1), tx), tz);
  return lerp(bottom, top, ty);
}

export function fbm2(seed: number, x: number, z: number, octaves = 4): number {
  let value = 0; let amplitude = 0.5; let frequency = 1; let total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    value += valueNoise2(seed + octave * 0x9e3779b9, x * frequency, z * frequency) * amplitude;
    total += amplitude; amplitude *= 0.5; frequency *= 2;
  }
  return value / total;
}

export function fbm3(seed: number, x: number, y: number, z: number, octaves = 3): number {
  let value = 0; let amplitude = 0.5; let frequency = 1; let total = 0;
  for (let octave = 0; octave < octaves; octave++) {
    value += valueNoise3(seed + octave * 0x9e3779b9, x * frequency, y * frequency, z * frequency) * amplitude;
    total += amplitude; amplitude *= 0.5; frequency *= 2;
  }
  return value / total;
}
