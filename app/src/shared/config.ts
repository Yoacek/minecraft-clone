export const SECTION_SIZE = 16;
export const SECTION_VOLUME = SECTION_SIZE ** 3;
export const MIN_BLOCK_Y = 0;
export const MAX_BLOCK_Y = 127;
export const MIN_SECTION_Y = Math.floor(MIN_BLOCK_Y / SECTION_SIZE);
export const MAX_SECTION_Y = Math.floor(MAX_BLOCK_Y / SECTION_SIZE);
export const TICK_RATE = 20;
export const TICK_MS = 1000 / TICK_RATE;

export interface WorldConfig {
  seed: string;
  renderDistance: number;
  minBlockY: number;
  maxBlockY: number;
}

export const defaultWorldConfig = (seed = "codex-world", renderDistance = 6): WorldConfig => ({
  seed,
  renderDistance: Math.max(2, Math.min(10, Math.floor(renderDistance))),
  minBlockY: MIN_BLOCK_Y,
  maxBlockY: MAX_BLOCK_Y,
});
