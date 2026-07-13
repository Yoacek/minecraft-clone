export interface InputFrame {
  forward: number; right: number; jump: boolean; breakBlock: boolean; placeBlock: boolean;
  lookX: number; lookY: number; hotbarDelta: number; hotbarSlot?: number;
}

export class InputManager {
  readonly #keys = new Set<string>();
  #lookX = 0; #lookY = 0; #breakBlock = false; #placeBlock = false; #hotbarDelta = 0; #hotbarSlot: number | undefined;
  constructor(readonly canvas: HTMLCanvasElement) {
    const requestPointerLock = (): void => {
      if (document.pointerLockElement === canvas) return;
      // Some browsers accept pointer lock on mouse-down while others require
      // the completed click. Retrying on click keeps both paths reliable.
      const request = canvas.requestPointerLock();
      if (request) void request.catch(() => undefined);
    };
    window.addEventListener("keydown", (event) => { this.#keys.add(event.code); if (/^Digit[1-9]$/.test(event.code)) this.#hotbarSlot = Number(event.code.at(-1)) - 1; });
    window.addEventListener("keyup", (event) => this.#keys.delete(event.code));
    canvas.addEventListener("mousedown", (event) => {
      const wasLocked = document.pointerLockElement === canvas;
      if (!wasLocked) requestPointerLock();
      if (event.button === 0) this.#breakBlock = true; if (event.button === 2) this.#placeBlock = true;
      // Do not cancel the initial primary press: browsers may need its click
      // event to grant pointer lock. Locked presses and right-click are safe.
      if (wasLocked || event.button === 2) event.preventDefault();
    });
    canvas.addEventListener("click", requestPointerLock);
    window.addEventListener("mousemove", (event) => { if (document.pointerLockElement === canvas) { this.#lookX += event.movementX; this.#lookY += event.movementY; } });
    window.addEventListener("contextmenu", (event) => { if (document.pointerLockElement === canvas) event.preventDefault(); });
    canvas.addEventListener("wheel", (event) => { this.#hotbarDelta += Math.sign(event.deltaY); event.preventDefault(); }, { passive: false });
  }
  consume(): InputFrame {
    const frame: InputFrame = {
      forward: Number(this.#keys.has("KeyW")) - Number(this.#keys.has("KeyS")),
      right: Number(this.#keys.has("KeyD")) - Number(this.#keys.has("KeyA")), jump: this.#keys.has("Space"),
      breakBlock: this.#breakBlock, placeBlock: this.#placeBlock, lookX: this.#lookX, lookY: this.#lookY, hotbarDelta: this.#hotbarDelta,
      ...(this.#hotbarSlot === undefined ? {} : { hotbarSlot: this.#hotbarSlot }),
    };
    this.#lookX = 0; this.#lookY = 0; this.#breakBlock = false; this.#placeBlock = false; this.#hotbarDelta = 0; this.#hotbarSlot = undefined;
    return frame;
  }
}
