export interface FrameTaskPort { onTask(handler: () => void): void; postTask(): void }

const createBrowserTaskPort = (): FrameTaskPort => {
  const channel = new MessageChannel();
  return { onTask: (handler) => { channel.port1.onmessage = handler; }, postTask: () => channel.port2.postMessage(undefined) };
};

/** Pumps frames as fast as the browser event loop permits, independently of display refresh. */
export class UncappedFrameScheduler {
  #running = false;
  constructor(readonly frame: (time: number) => void, readonly port: FrameTaskPort = createBrowserTaskPort(), readonly now: () => number = () => performance.now()) {
    port.onTask(() => { if (!this.#running) return; this.frame(this.now()); this.port.postTask(); });
  }
  start(): void { if (this.#running) return; this.#running = true; this.port.postTask(); }
  stop(): void { this.#running = false; }
}
