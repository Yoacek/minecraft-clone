import type { NamespacedId } from "../../shared/types";

const ID_PATTERN = /^[a-z0-9_.-]+:[a-z0-9_./-]+$/;

export class Registry<T extends { id: NamespacedId }> {
  readonly #entries = new Map<NamespacedId, T>();
  #frozen = false;

  constructor(readonly name: string) {}

  register(entry: T): void {
    if (this.#frozen) throw new Error(`${this.name} registry is frozen`);
    if (!ID_PATTERN.test(entry.id)) throw new Error(`Invalid namespaced ID "${entry.id}" in ${this.name}`);
    if (this.#entries.has(entry.id)) throw new Error(`Duplicate ${this.name} ID "${entry.id}"`);
    this.#entries.set(entry.id, entry);
  }

  get(id: NamespacedId): T {
    const value = this.#entries.get(id);
    if (!value) throw new Error(`Unknown ${this.name} ID "${id}"`);
    return value;
  }

  has(id: NamespacedId): boolean { return this.#entries.has(id); }
  values(): readonly T[] { return [...this.#entries.values()]; }
  freeze(): void { this.#frozen = true; }
  get frozen(): boolean { return this.#frozen; }
  get size(): number { return this.#entries.size; }
}

export interface RuntimeIdMap {
  idToRuntime: ReadonlyMap<NamespacedId, number>;
  runtimeToId: readonly NamespacedId[];
}

export function compileRuntimeIds<T extends { id: NamespacedId }>(registry: Registry<T>, first?: NamespacedId): RuntimeIdMap {
  const ids = registry.values().map((entry) => entry.id).sort();
  if (first) {
    const index = ids.indexOf(first);
    if (index < 0) throw new Error(`Required first ID "${first}" is missing`);
    ids.splice(index, 1);
    ids.unshift(first);
  }
  if (ids.length > 65_535) throw new Error(`${registry.name} exceeds Uint16 runtime ID capacity`);
  return { runtimeToId: ids, idToRuntime: new Map(ids.map((id, index) => [id, index])) };
}
