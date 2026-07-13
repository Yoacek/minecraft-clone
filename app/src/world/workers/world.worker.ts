/// <reference lib="webworker" />
import { generateColumn } from "../generation/generateColumn";
import { meshSection } from "../meshing/meshSection";
import type { WorkerResult, WorkerTask } from "./protocol";

const context: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;
context.onmessage = (event: MessageEvent<WorkerTask>) => {
  const task = event.data;
  try {
    let result: WorkerResult;
    if (task.kind === "generate") {
      const sections = generateColumn(task.seed, task.coord, task.minBlockY, task.maxBlockY, task.catalog);
      result = { kind: "generated", jobId: task.jobId, epoch: task.epoch, coord: task.coord, sections };
      context.postMessage(result, sections.map((section) => section.blocks.buffer));
    } else {
      const layers = meshSection(task.coord, task.blocks, task.neighbors, task.catalog);
      result = { kind: "meshed", jobId: task.jobId, epoch: task.epoch, coord: task.coord, version: task.version, layers };
      const transfers: Transferable[] = [];
      for (const layer of Object.values(layers)) transfers.push(layer.positions.buffer, layer.normals.buffer, layer.uvs.buffer, layer.indices.buffer);
      context.postMessage(result, transfers);
    }
  } catch (error) {
    const result: WorkerResult = { kind: "failed", jobId: task.jobId, message: error instanceof Error ? error.message : String(error) };
    context.postMessage(result);
  }
};
