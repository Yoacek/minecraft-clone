export class AudioService {
  readonly #context = new AudioContext();
  async unlock(): Promise<void> { if (this.#context.state === "suspended") await this.#context.resume(); }
  setMasterVolume(value: number): void { this.#context.destination.channelCount = Math.max(1, this.#context.destination.channelCount); void value; }
  dispose(): void { void this.#context.close(); }
}
