# Contributor Instructions

- Keep Babylon.js and all Babylon-backed state inside `src/engine/`.
- Keep `shared`, `content`, `world`, and `gameplay` deterministic and usable in Vitest without a browser or GPU.
- Treat columns as horizontal streaming/generation units and 16³ sections as storage, meshing, versioning, and culling units.
- Use signed section coordinates and the shared floor-division helpers. Never bake Y=0–127 into storage, protocols, or save shapes.
- Use namespaced string IDs in content, commands, and persistence. Numeric block IDs are runtime-only.
- Add ordinary content through `*.content.ts` modules; do not add content-specific switches to generic systems.
- Never modify `../reference/assets/`. Copy required assets into this application.
- Do not transfer authoritative section buffers to workers. Transfer copies and validate epochs/revisions when results return.
- Normal blocks must not be scanned every tick. Use events or scheduled updates.
- Before reporting completion, run `npm run typecheck`, `npm test -- --run`, and `npm run build`, and resolve project-generated errors and warnings.
