import { afterEach, describe, expect, it, vi } from "vitest";
import { InputManager } from "./InputManager";

const originalWindow = globalThis.window;
const originalDocument = globalThis.document;

const mouseEvent = (type: string, properties: { button?: number; movementX?: number; movementY?: number } = {}): Event => {
  const event = new Event(type, { cancelable: true });
  for (const [key, value] of Object.entries(properties)) Object.defineProperty(event, key, { value });
  return event;
};

function setup(lockOnMouseDown = true) {
  const windowTarget = new EventTarget();
  const canvas = new EventTarget() as EventTarget & { requestPointerLock: () => Promise<void> };
  const documentStub: { pointerLockElement: EventTarget | null } = { pointerLockElement: null };
  let lockRequests = 0;
  canvas.requestPointerLock = vi.fn(async () => {
    lockRequests++;
    if (!lockOnMouseDown && lockRequests === 1) throw new Error("mouse-down lock rejected");
    documentStub.pointerLockElement = canvas;
  });
  Object.defineProperty(globalThis, "window", { configurable: true, value: windowTarget });
  Object.defineProperty(globalThis, "document", { configurable: true, value: documentStub });
  const input = new InputManager(canvas as unknown as HTMLCanvasElement);
  return { canvas, input, windowTarget };
}

afterEach(() => {
  Object.defineProperty(globalThis, "window", { configurable: true, value: originalWindow });
  Object.defineProperty(globalThis, "document", { configurable: true, value: originalDocument });
});

describe("InputManager pointer lock interactions", () => {
  it("requests lock and captures a primary action on mouse-down", () => {
    const { canvas, input } = setup(); const event = mouseEvent("mousedown", { button: 0 }); canvas.dispatchEvent(event);
    expect(canvas.requestPointerLock).toHaveBeenCalledOnce(); expect(event.defaultPrevented).toBe(false); expect(input.consume().breakBlock).toBe(true);
  });

  it("retries pointer lock on click when the mouse-down request is rejected", async () => {
    const { canvas } = setup(false); canvas.dispatchEvent(mouseEvent("mousedown", { button: 0 })); await Promise.resolve(); canvas.dispatchEvent(mouseEvent("click"));
    expect(canvas.requestPointerLock).toHaveBeenCalledTimes(2); await Promise.resolve(); expect(document.pointerLockElement).toBe(canvas);
  });

  it("continues accumulating mouse look after primary mouse-down", () => {
    const { canvas, input, windowTarget } = setup(); canvas.dispatchEvent(mouseEvent("mousedown", { button: 0 })); input.consume();
    windowTarget.dispatchEvent(mouseEvent("mousemove", { movementX: 12, movementY: -5 }));
    expect(input.consume()).toMatchObject({ lookX: 12, lookY: -5 });
  });

  it("captures secondary placement on mouse-down", () => {
    const { canvas, input } = setup(); canvas.dispatchEvent(mouseEvent("mousedown", { button: 2 }));
    expect(input.consume().placeBlock).toBe(true);
  });
});
