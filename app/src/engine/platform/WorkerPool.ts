import type { WorkerResult, WorkerTask } from "../../world/workers/protocol";

interface QueueEntry { task: WorkerTask; transfers: Transferable[]; resolve: (result: WorkerResult) => void; reject: (error: Error) => void }
interface WorkerSlot { worker: Worker; busy: boolean; jobId: number | undefined }

export class WorkerPool {
  readonly #slots: WorkerSlot[] = [];
  readonly #queue: QueueEntry[] = [];
  readonly #pending = new Map<number, QueueEntry>();
  constructor(count = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1))) {
    for (let index = 0; index < count; index++) {
      const worker = new Worker(new URL("../../world/workers/world.worker.ts", import.meta.url), { type: "module" });
      const slot: WorkerSlot = { worker, busy: false, jobId: undefined };
      worker.onmessage = (event: MessageEvent<WorkerResult>) => this.#complete(slot, event.data);
      worker.onerror = (event) => this.#failSlot(slot, new Error(event.message));
      this.#slots.push(slot);
    }
  }
  run(task: WorkerTask, transfers: Transferable[] = []): Promise<WorkerResult> {
    return new Promise((resolve, reject) => { this.#queue.push({ task, transfers, resolve, reject }); this.#pump(); });
  }
  cancelQueued(predicate: (task: WorkerTask) => boolean): void {
    for (let index = this.#queue.length - 1; index >= 0; index--) {
      const entry = this.#queue[index];
      if (entry && predicate(entry.task)) { this.#queue.splice(index, 1); entry.reject(new Error("Worker job cancelled")); }
    }
  }
  get activeJobs(): number { return this.#pending.size; }
  get queuedJobs(): number { return this.#queue.length; }
  dispose(): void { for (const slot of this.#slots) slot.worker.terminate(); this.#slots.length = 0; }
  #pump(): void {
    for (const slot of this.#slots) {
      if (slot.busy) continue;
      const entry = this.#queue.shift(); if (!entry) return;
      slot.busy = true; slot.jobId = entry.task.jobId; this.#pending.set(entry.task.jobId, entry); slot.worker.postMessage(entry.task, entry.transfers);
    }
  }
  #complete(slot: WorkerSlot, result: WorkerResult): void {
    const entry = this.#pending.get(result.jobId); this.#pending.delete(result.jobId); slot.busy = false; slot.jobId = undefined;
    if (entry) result.kind === "failed" ? entry.reject(new Error(result.message)) : entry.resolve(result);
    this.#pump();
  }
  #failSlot(slot: WorkerSlot, error: Error): void {
    slot.busy = false; const id = slot.jobId; slot.jobId = undefined;
    if (id !== undefined) { const entry = this.#pending.get(id); this.#pending.delete(id); entry?.reject(error); }
    this.#pump();
  }
}
