import { describe, expect, it, vi } from "vitest";
import { UncappedFrameScheduler, type FrameTaskPort } from "./UncappedFrameScheduler";

class FakePort implements FrameTaskPort {
  handler: (() => void) | undefined; posts = 0;
  onTask(handler: () => void): void { this.handler = handler; }
  postTask(): void { this.posts++; }
  run(): void { this.handler?.(); }
}

describe("UncappedFrameScheduler", () => {
  it("queues consecutive frames without requestAnimationFrame", () => {
    const port = new FakePort(); const frame = vi.fn(); const scheduler = new UncappedFrameScheduler(frame, port, () => 123);
    scheduler.start(); expect(port.posts).toBe(1); port.run(); expect(frame).toHaveBeenCalledWith(123); expect(port.posts).toBe(2);
  });
  it("stops queueing work after stop", () => {
    const port = new FakePort(); const frame = vi.fn(); const scheduler = new UncappedFrameScheduler(frame, port, () => 0);
    scheduler.start(); scheduler.stop(); port.run(); expect(frame).not.toHaveBeenCalled(); expect(port.posts).toBe(1);
  });
});
