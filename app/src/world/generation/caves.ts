import type { CaveCarverKind } from "../../content/types";
import { fbm3, hashSeed, valueNoise3 } from "./noise";

export interface RuntimeCaveCarver { kind: CaveCarverKind; minY: number; maxY: number; frequency: number; threshold: number }
export interface RuntimeCaveBiome {
  id: string; minY: number; maxY: number; selectionScale: number; carvers: readonly RuntimeCaveCarver[];
  rockPalette: readonly number[]; rockScale: number; rockThreshold: number;
}

export function sampleCaveBiome(seed: number, x: number, y: number, z: number, biomes: readonly RuntimeCaveBiome[]): RuntimeCaveBiome | undefined {
  const candidates = biomes.filter((biome) => y >= biome.minY && y <= biome.maxY); if (candidates.length === 0) return undefined;
  if (candidates.length === 1) return candidates[0];
  let selected = candidates[0] as RuntimeCaveBiome; let best = -Infinity;
  for (const biome of candidates) {
    const scale = biome.selectionScale; const score = valueNoise3(seed ^ hashSeed(biome.id), x * scale, y * scale, z * scale);
    if (score > best) { best = score; selected = biome; }
  }
  return selected;
}

export function activeCaveCarvers(seed: number, x: number, y: number, z: number, biome: RuntimeCaveBiome): CaveCarverKind[] {
  const active: CaveCarverKind[] = [];
  for (const carver of biome.carvers) {
    if (y < carver.minY || y > carver.maxY) continue;
    const frequency = carver.frequency; const salt = hashSeed(`${biome.id}:${carver.kind}`);
    if (carver.kind === "spaghetti") {
      const first = Math.abs(valueNoise3(seed ^ salt, x * frequency, y * frequency * 1.35, z * frequency));
      const second = Math.abs(valueNoise3(seed ^ salt ^ 0x68bc21eb, x * frequency, y * frequency * 1.35, z * frequency));
      if (first + second < carver.threshold) active.push(carver.kind);
    } else if (carver.kind === "open") {
      if (fbm3(seed ^ salt, x * frequency, y * frequency * 0.72, z * frequency) > carver.threshold) active.push(carver.kind);
    } else {
      // Two intersecting, gently warped fields form discontinuous worm-like
      // tunnels, matching the branching character of classic cave carvers.
      const gate = valueNoise3(seed ^ salt ^ 0x2f6e2b1, x * frequency * 0.38, y * frequency * 0.38, z * frequency * 0.38);
      const warp = gate * 1.8; const first = valueNoise3(seed ^ salt, (x + warp) * frequency, y * frequency, z * frequency);
      const second = valueNoise3(seed ^ salt ^ 0x51ed270b, x * frequency, (y - warp) * frequency, (z + warp) * frequency);
      const radius = carver.threshold * (0.8 + Math.max(0, gate) * 1.4);
      if (Math.hypot(first, second) < radius && gate > -0.28) active.push(carver.kind);
    }
  }
  return active;
}

export function sampleCaveRock(seed: number, x: number, y: number, z: number, biome: RuntimeCaveBiome): number | undefined {
  if (biome.rockPalette.length === 0) return undefined; const salt = hashSeed(`${biome.id}:rocks`); const scale = biome.rockScale;
  if (valueNoise3(seed ^ salt, x * scale, y * scale, z * scale) <= biome.rockThreshold) return undefined;
  const selector = valueNoise3(seed ^ salt ^ 0x51ed270b, x * scale * 0.8, y * scale * 0.8, z * scale * 0.8);
  const index = Math.min(biome.rockPalette.length - 1, Math.floor((selector + 1) * 0.5 * biome.rockPalette.length)); return biome.rockPalette[index];
}
