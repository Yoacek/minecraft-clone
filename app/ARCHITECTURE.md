# Architecture

## Dependency rules

`shared` contains plain contracts and utilities. `content` depends only on `shared`; `world` depends on content contracts and shared types; `gameplay` depends on world/content/shared. `engine` adapts these layers to Babylon.js and browser APIs. The composition root in `main.ts` is the only place that wires every layer together. `ui` consumes read-only view data.

Babylon.js types, scenes, materials, vectors, and meshes must stay in `engine`. World and gameplay state consists only of plain objects, typed arrays, maps, and stable namespaced IDs. An automated architecture test enforces this import boundary.

## Columns, sections, and coordinates

A column is the horizontal generation and streaming unit, addressed by signed `(columnX, columnZ)`. A column owns a sparse map of independently versioned sections. A section is the storage, meshing, culling, and neighbor-update unit: 16×16×16 blocks stored in a 4,096-element `Uint16Array`.

V1 generates global Y=0–127, or section Y=0–7, and streams complete columns only. Those bounds are generation policy, not storage constraints. Section coordinates are signed in all APIs, worker messages, neighbor lookups, edit records, and save interfaces. Floor division and positive modulo make negative coordinates valid. Expanding generation vertically later changes the configured bounds and streaming policy rather than the storage model.

The local index is `localY * 256 + localZ * 16 + localX`. Stable string IDs such as `core:stone` are compiled to session-local `Uint16` values after content validation. Runtime numeric IDs never appear in save data.

Missing sections inside a fully generated column are air. A missing column is unknown: rendering temporarily exposes border faces, while collision treats it as solid. This prevents the player from entering data that has not arrived.

## Generation and meshing

Generation hashes the world seed and global coordinates. Surface biomes remain a blended X/Z height field, while cave biomes are selected independently from X/Y/Z noise and vertical ranges. Cave-biome data supplies spaghetti, open-chamber, and classic tunnel carvers plus a rock palette, so later underground biomes can change topology and geology without generator switches. The pipeline fills terrain, applies volumetric geology and caves below a protected surface roof, then places registered trees and vegetation. Tree anchors come from deterministic global spacing cells; each column reconstructs every tree whose canopy can overlap it, preventing seams and generation-order dependence.

Workers generate a column once and return a transferable buffer for each non-empty section. Meshing jobs receive a copy of one section and compact 16×16 border slices from its six neighbors. The visible-face mesher emits independent opaque, cutout, and transparent typed geometry. Its interface does not expose Babylon, so the implementation can later be replaced by greedy meshing without changing storage or rendering ownership.

Each worker job carries a job ID, column epoch, section coordinate, and mesh revision. Queued work is cancellable; results whose column was unloaded/replaced or whose mesh revision is stale are ignored. A border edit remeshes only its section and the directly adjacent section. Neighbor column arrival/unload remeshes affected sections.

## Simulation and rendering

The main loop accumulates real time and runs authoritative player/world updates at 20 ticks per second, capped at five catch-up ticks per frame. Rendering uses an uncapped `MessageChannel` task pump, independently of display refresh, and interpolates between the last two player positions. UI reconstruction is throttled separately. Mouse look is applied at frame rate.

Babylon attempts WebGPU asynchronously and falls back to WebGL 2. A section produces at most one Babylon mesh for each non-empty render layer, and Babylon performs frustum culling from section bounds. The block atlas is assembled at startup from validated 16×16 sources with nearest-neighbor filtering and no mipmaps.

Normal blocks have no per-tick cost. Optional behavior hooks are invoked by interactions, explicit neighbor events, or the scheduled-update queue.

## Content and persistence

`*.content.ts` modules are discovered eagerly by Vite. Registries exist for blocks, items, surface biomes, cave biomes, recipes, mobs, and terrain features. Startup rejects malformed/duplicate IDs, broken references, invalid stacks, missing textures, non-16×16 textures, or an absent technical air block before runtime IDs are created.

`SaveGameV1` is versioned and groups block changes by signed section coordinate, local index, and namespaced block ID. V1 uses an in-memory repository: edits survive column unload/regeneration but are intentionally lost on refresh. A future IndexedDB adapter can implement the existing repository port.

## Known v1 limitations

Persistence across refresh, vertical streaming, greedy meshing, voxel lighting, ambient occlusion, sophisticated transparent sorting, ores, structures, crafting, mobs, saplings/tree growth, leaf decay, audio content, multiplayer, and mobile controls are deferred.
