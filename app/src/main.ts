import "./style.css";
import { loadContent, compileContent } from "./content/content";
import { validateContent } from "./content/validation/validateContent";
import { loadImage } from "./engine/rendering/TextureAtlas";
import { Renderer } from "./engine/rendering/Renderer";
import { WorkerPool } from "./engine/platform/WorkerPool";
import { InputManager, type InputFrame } from "./engine/input/InputManager";
import { defaultWorldConfig, TICK_MS } from "./shared/config";
import { WorldStore } from "./world/chunks/WorldStore";
import { createGenerationCatalog } from "./world/generation/catalog";
import { WorldStreamer } from "./world/streaming/WorldStreamer";
import { PlayerController } from "./gameplay/player/PlayerController";
import { Inventory } from "./gameplay/inventory/Inventory";
import { InteractionController } from "./gameplay/interaction/InteractionController";
import { GameUi } from "./ui/GameUi";
import { blockToSection } from "./world/chunks/coordinates";
import { UncappedFrameScheduler } from "./engine/platform/UncappedFrameScheduler";

async function start(): Promise<void> {
  const ui = new GameUi();
  try {
    const options = await ui.showLauncher(); const config = defaultWorldConfig(options.seed, options.renderDistance);
    const registries = await loadContent(); await validateContent(registries, async (url) => { await loadImage(url); }); const content = compileContent(registries);
    const canvas = document.querySelector<HTMLCanvasElement>("#game-canvas"); if (!canvas) throw new Error("Missing game canvas");
    const renderer = await Renderer.create(canvas, content); const workers = new WorkerPool(); const store = new WorldStore(content);
    const streamer = new WorldStreamer(store, workers, renderer, config, createGenerationCatalog(content), renderer.meshingCatalog);
    const player = new PlayerController(store, content); const inventory = new Inventory(); const interactions = new InteractionController(store, content, inventory, player); const input = new InputManager(canvas);
    let accumulator = 0; let previousTime = performance.now(); let lastUiTime = -Infinity; let lastFrame: InputFrame = input.consume(); let lastColumn = "";
    const frame = (time: number): void => {
      const delta = Math.min(250, time - previousTime); previousTime = time; accumulator += delta;
      lastFrame = input.consume(); player.updateLook(lastFrame.lookX, lastFrame.lookY);
      if (lastFrame.hotbarSlot !== undefined) inventory.select(lastFrame.hotbarSlot); inventory.cycle(lastFrame.hotbarDelta);
      if (lastFrame.breakBlock) for (const changed of interactions.breakTarget()) streamer.blockChanged(changed);
      if (lastFrame.placeBlock) for (const changed of interactions.placeSelected()) streamer.blockChanged(changed);
      let catchups = 0; while (accumulator >= TICK_MS && catchups < 5) { player.tick(lastFrame); accumulator -= TICK_MS; catchups++; }
      if (catchups === 5 && accumulator >= TICK_MS) accumulator = 0;
      const mapped = blockToSection(player.position); const column = `${mapped.section.x},${mapped.section.z}`; if (column !== lastColumn) { lastColumn = column; streamer.update({ x: mapped.section.x, z: mapped.section.z }); }
      const hit = interactions.updateTarget(); renderer.setTarget(hit?.block); renderer.updateCamera(player.interpolated(accumulator / TICK_MS), player.yaw, player.pitch, config.renderDistance);
      if (time - lastUiTime >= 100) { lastUiTime = time; ui.updateHotbar(inventory, content); ui.updateDebug(renderer, player, streamer, workers); }
      renderer.render();
    };
    streamer.update({ x: 0, z: 0 }); new UncappedFrameScheduler(frame).start();
  } catch (error) { console.error(error); ui.fatal(error); }
}

void start();
