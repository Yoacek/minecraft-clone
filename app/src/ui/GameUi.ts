import type { Inventory } from "../gameplay/inventory/Inventory";
import type { PlayerController } from "../gameplay/player/PlayerController";
import type { Renderer } from "../engine/rendering/Renderer";
import type { WorkerPool } from "../engine/platform/WorkerPool";
import type { WorldStreamer } from "../world/streaming/WorldStreamer";
import { blockToSection } from "../world/chunks/coordinates";
import type { RuntimeContent } from "../content/content";

export interface LaunchOptions { seed: string; renderDistance: number }

export class GameUi {
  readonly root: HTMLElement;
  readonly debug = document.createElement("pre");
  readonly hotbar = document.createElement("div");
  readonly crosshair = document.createElement("div");
  constructor() {
    const root = document.querySelector<HTMLElement>("#ui-root"); if (!root) throw new Error("Missing #ui-root"); this.root = root;
    this.debug.className = "debug"; this.hotbar.className = "hotbar"; this.crosshair.className = "crosshair"; this.crosshair.textContent = "+";
    root.append(this.debug, this.hotbar, this.crosshair); this.setPlaying(false);
  }
  showLauncher(): Promise<LaunchOptions> {
    return new Promise((resolve) => {
      const panel = document.createElement("form"); panel.className = "launcher";
      panel.innerHTML = `<h1>Voxel Sandbox</h1><label>World seed<input name="seed" value="codex-world" maxlength="80"></label><label>Render distance <output>6</output><input name="distance" type="range" min="2" max="10" value="6"></label><button type="submit">Play</button><p>WASD · Space · Mouse · 1–3</p>`;
      const range = panel.elements.namedItem("distance") as HTMLInputElement; const output = panel.querySelector("output") as HTMLOutputElement;
      range.addEventListener("input", () => { output.value = range.value; });
      panel.addEventListener("submit", (event) => { event.preventDefault(); const seed = (panel.elements.namedItem("seed") as HTMLInputElement).value.trim() || "codex-world"; panel.remove(); this.setPlaying(true); resolve({ seed, renderDistance: Number(range.value) }); });
      this.root.append(panel);
    });
  }
  setPlaying(playing: boolean): void { this.debug.hidden = !playing; this.hotbar.hidden = !playing; this.crosshair.hidden = !playing; }
  updateHotbar(inventory: Inventory, content: RuntimeContent): void {
    this.hotbar.replaceChildren(...inventory.slots.map((stack, index) => {
      const slot = document.createElement("div"); slot.className = `slot${index === inventory.selected ? " selected" : ""}`; slot.style.left = `${4 + index * 40}px`; slot.title = stack ? content.registries.items.get(stack.id).displayName : `Slot ${index + 1}`;
      if (stack) { const item = content.registries.items.get(stack.id); if (item.icon) { const image = document.createElement("img"); image.src = item.icon; image.alt = item.displayName; slot.append(image); } const count = document.createElement("em"); count.textContent = String(stack.count); slot.append(count); }
      return slot;
    }));
  }
  updateDebug(renderer: Renderer, player: PlayerController, streamer: WorldStreamer, workers: WorkerPool): void {
    const mapped = blockToSection(player.position);
    this.debug.textContent = [
      `${renderer.fps.toFixed(0)} FPS · ${renderer.backend}`,
      `XYZ ${player.position.x.toFixed(2)} / ${player.position.y.toFixed(2)} / ${player.position.z.toFixed(2)}`,
      `Column ${mapped.section.x}, ${mapped.section.z} · Section ${mapped.section.x}, ${mapped.section.y}, ${mapped.section.z}`,
      `Loaded ${streamer.loadedColumns} columns / ${streamer.loadedSections} sections`,
      `Worker jobs ${workers.activeJobs} active / ${workers.queuedJobs} queued`,
    ].join("\n");
  }
  fatal(error: unknown): void { this.root.replaceChildren(); const panel = document.createElement("div"); panel.className = "fatal"; panel.innerHTML = `<h1>Unable to start</h1><pre>${escapeHtml(error instanceof Error ? error.message : String(error))}</pre>`; this.root.append(panel); }
}

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" })[character] as string);
