import granite from "../../../assets/textures/block/granite.png?url";
import andesite from "../../../assets/textures/block/andesite.png?url";
import diorite from "../../../assets/textures/block/diorite.png?url";
import limestone from "../../../assets/textures/block/limestone.png?url";
import marble from "../../../assets/textures/block/marble.png?url";
import slate from "../../../assets/textures/block/slate.png?url";
import type { ContentModule, FaceTextures, TextureSource } from "../../types";

const allFaces = (texture: TextureSource): FaceTextures => ({ top: texture, bottom: texture, north: texture, south: texture, east: texture, west: texture });
const rocks = [
  ["granite", "Granite", granite], ["andesite", "Andesite", andesite], ["diorite", "Diorite", diorite],
  ["limestone", "Limestone", limestone], ["marble", "Marble", marble], ["slate", "Slate", slate],
] as const;

export default {
  blocks: rocks.map(([path, displayName, texture]) => ({
    id: `core:${path}`, displayName, solid: true, opaque: true, breakable: true, renderLayer: "opaque" as const,
    drops: `core:${path}`, tags: ["natural", "stone"], textures: allFaces({ source: texture }),
  })),
  items: rocks.map(([path, displayName, texture]) => ({ id: `core:${path}`, displayName, placeBlock: `core:${path}`, icon: { source: texture }, maxStack: 999 })),
  caveBiomes: [{
    id: "core:overworld_caves", displayName: "Overworld Caves", minY: 2, maxY: 72, selectionScale: 0.008,
    carvers: [
      { kind: "spaghetti", minY: 8, maxY: 62, frequency: 0.038, threshold: 0.19 },
      { kind: "open", minY: 5, maxY: 44, frequency: 0.021, threshold: 0.55 },
      { kind: "classic", minY: 7, maxY: 58, frequency: 0.061, threshold: 0.052 },
    ],
    rockPalette: ["core:granite", "core:andesite", "core:diorite", "core:limestone", "core:marble", "core:slate"], rockScale: 0.075, rockThreshold: 0.38,
  }],
} satisfies ContentModule;
