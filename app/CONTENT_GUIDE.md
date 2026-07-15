# Content Guide

Content IDs must match `namespace:path`, use lowercase ASCII characters, and remain stable after release. Definition files live below `src/content/definitions/` and must end in `.content.ts`; Vite discovers them automatically.

## Add a basic block

1. Add one or more 16×16 PNG files under `src/assets/textures/block/`. Do not edit files in `../reference/`. (You can take the assets from `../reference/` or generate them PROGRAMATICALLY)
2. Create `src/content/definitions/<namespace>/<block>.content.ts`.
3. Import each PNG with `?url` and default-export a `ContentModule` containing the block. A basic opaque cube looks like:

```ts
import texture from "../../../assets/textures/block/example.png?url";
import type { ContentModule, FaceTextures } from "../../types";

const faces: FaceTextures = {
  top: { source: texture }, bottom: { source: texture },
  north: { source: texture }, south: { source: texture },
  east: { source: texture }, west: { source: texture },
};

export default {
  blocks: [{
    id: "example:block",
    displayName: "Example Block",
    solid: true,
    opaque: true,
    breakable: true,
    renderLayer: "opaque",
    textures: faces,
    drops: "example:block",
  }],
  items: [{
    id: "example:block",
    displayName: "Example Block",
    placeBlock: "example:block",
    maxStack: 999,
  }],
} satisfies ContentModule;
```

4. Omit the item and `drops` when the block must not be obtainable. Use `cutout` or `transparent` only when its texture and occlusion behavior require that layer. Optional behavior hooks belong on the block definition and must use the plain `BlockBehaviorContext`.
5. Run `npm run typecheck`, `npm test -- --run`, and `npm run build`. Startup validation will report missing textures, invalid IDs, and broken item/drop references together.

No registry, mesher, worker, renderer, inventory, or switch statement needs modification for an ordinary cube block.

## Add a biome

1. Ensure every surface, subsurface, stone, and optional feature ID already exists in its registry.
2. Create `src/content/definitions/<namespace>/<biome>.content.ts` and export:

```ts
import type { ContentModule } from "../../types";

export default {
  biomes: [{
    id: "example:highlands",
    displayName: "Highlands",
    terrain: {
      baseHeight: 72,
      broadAmplitude: 18,
      detailAmplitude: 4,
      frequency: 0.01,
      surface: "core:grass",
      subsurface: "core:dirt",
      subsurfaceDepth: 4,
      stone: "core:stone",
    },
    features: [],
  }],
} satisfies ContentModule;
```

3. The biome registry is compiled into the worker catalog automatically; the selector divides its deterministic climate range across every registered biome and blends adjacent height parameters.
4. Add deterministic generation tests covering its surface and terrain range, then run all verification commands.

Biome terrain values are world-generation data. Changing them alters newly generated terrain and should accompany a generation-version change once durable persistence is implemented.

## Add a tree or plant feature

1. Define every block used by the feature normally. Logs are opaque cubes and may use different `top`/`bottom` and side textures. Leaves use `renderLayer: "cutout"`. Plants use `model: "cross"`, `solid: false`, and either a `single` crossed texture or `bottom`/`top` textures.
2. For a supported plant, add `plant: { support: "namespace:block", height: 1 }`. Use height `2` for a two-block plant. Generic placement, breaking, and neighbor validation will place/remove the full plant and remove it when its support becomes invalid.
3. Register the feature in the same or another `*.content.ts` module:

```ts
features: [
  {
    id: "example:maple_tree",
    kind: "tree",
    log: "example:maple_log",
    leaves: "example:maple_leaves",
    support: "core:grass",
    minHeight: 4,
    maxHeight: 7,
    canopyRadius: 2,
  },
  { id: "example:flowers", kind: "plant", block: "example:flower" },
]
```

4. Reference registered features from any biome. Tree `spacing` is the size of deterministic global placement cells; `chance` is the chance that a cell produces its candidate. Plant chance is evaluated per surface block:

```ts
features: [
  { feature: "example:maple_tree", spacing: 12, chance: 0.8 },
  { feature: "example:flowers", chance: 0.12 },
]
```

Trees are reconstructed from global seed/cell coordinates in every affected column, including canopy overlap from neighboring columns. Feature code must remain independent of chunk generation order. Add deterministic tests for borders, vertical section crossings, support requirements, and the intended biome distribution.

## Add a cave biome

Cave biomes are independent volumetric regions selected from world X/Y/Z and a vertical range. Add a `caveBiomes` entry to a content module with one or more data-driven `spaghetti`, `open`, or `classic` carvers and a registered rock palette. `selectionScale` controls the size of future 3D biome regions; carver frequency and threshold control cave scale and rarity. `rockScale` and `rockThreshold` control contiguous geological formations. The generic generator compiles namespaced rock IDs to runtime IDs and needs no content-specific branch.

The six core geology textures are reproducibly generated with `npm run generate:textures`. Keep generated outputs under `src/assets/textures/block/` and commit the generator whenever its visual algorithm changes.
