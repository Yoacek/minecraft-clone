import grassTop from "../../../assets/textures/block/grass_block_top.png?url";
import grassSide from "../../../assets/textures/block/grass_block_side.png?url";
import grassOverlay from "../../../assets/textures/block/grass_block_side_overlay.png?url";
import dirt from "../../../assets/textures/block/dirt.png?url";
import stone from "../../../assets/textures/block/stone.png?url";
import bedrock from "../../../assets/textures/block/bedrock.png?url";
import oakLog from "../../../assets/textures/block/oak_log.png?url";
import oakLogTop from "../../../assets/textures/block/oak_log_top.png?url";
import oakLeaves from "../../../assets/textures/block/oak_leaves.png?url";
import shortGrass from "../../../assets/textures/block/short_grass.png?url";
import tallGrassBottom from "../../../assets/textures/block/tall_grass_bottom.png?url";
import tallGrassTop from "../../../assets/textures/block/tall_grass_top.png?url";
import type { ContentModule, FaceTextures, TextureSource } from "../../types";

const allFaces = (texture: TextureSource): FaceTextures => ({
  top: texture, bottom: texture, north: texture, south: texture, east: texture, west: texture,
});

const module: ContentModule = {
  blocks: [
    { id: "core:air", displayName: "Air", solid: false, opaque: false, breakable: false, renderLayer: "transparent" },
    {
      id: "core:grass", displayName: "Grass Block", solid: true, opaque: true, breakable: true,
      renderLayer: "opaque", drops: "core:grass", tags: ["natural", "surface"],
      textures: {
        top: { source: grassTop, tint: "#79a94b" }, bottom: { source: dirt },
        north: { source: grassSide, overlay: grassOverlay, tint: "#79a94b" },
        south: { source: grassSide, overlay: grassOverlay, tint: "#79a94b" },
        east: { source: grassSide, overlay: grassOverlay, tint: "#79a94b" },
        west: { source: grassSide, overlay: grassOverlay, tint: "#79a94b" },
      },
    },
    { id: "core:dirt", displayName: "Dirt", solid: true, opaque: true, breakable: true, renderLayer: "opaque", drops: "core:dirt", textures: allFaces({ source: dirt }) },
    { id: "core:stone", displayName: "Stone", solid: true, opaque: true, breakable: true, renderLayer: "opaque", drops: "core:stone", textures: allFaces({ source: stone }) },
    { id: "core:bedrock", displayName: "Bedrock", solid: true, opaque: true, breakable: false, renderLayer: "opaque", tags: ["unbreakable"], textures: allFaces({ source: bedrock }) },
    {
      id: "core:oak_log", displayName: "Oak Log", solid: true, opaque: true, breakable: true, renderLayer: "opaque",
      textures: { top: { source: oakLogTop }, bottom: { source: oakLogTop }, north: { source: oakLog }, south: { source: oakLog }, east: { source: oakLog }, west: { source: oakLog } },
    },
    { id: "core:oak_leaves", displayName: "Oak Leaves", solid: true, opaque: false, breakable: true, renderLayer: "cutout", textures: allFaces({ source: oakLeaves, tint: "#5f8f3a" }) },
    { id: "core:short_grass", displayName: "Short Grass", solid: false, opaque: false, breakable: true, renderLayer: "cutout", model: "cross", crossTextures: { single: { source: shortGrass, tint: "#79a94b" } }, plant: { support: "core:grass", height: 1 } },
    { id: "core:tall_grass", displayName: "Tall Grass", solid: false, opaque: false, breakable: true, renderLayer: "cutout", model: "cross", crossTextures: { bottom: { source: tallGrassBottom, tint: "#79a94b" }, top: { source: tallGrassTop, tint: "#79a94b" } }, plant: { support: "core:grass", height: 2 } },
  ],
  items: [
    { id: "core:grass", displayName: "Grass Block", placeBlock: "core:grass", icon: { source: grassTop, tint: "#79a94b" }, maxStack: 999 },
    { id: "core:dirt", displayName: "Dirt", placeBlock: "core:dirt", icon: { source: dirt }, maxStack: 999 },
    { id: "core:stone", displayName: "Stone", placeBlock: "core:stone", icon: { source: stone }, maxStack: 999 },
    { id: "core:oak_log", displayName: "Oak Log", placeBlock: "core:oak_log", icon: { source: oakLog }, maxStack: 999 },
    { id: "core:oak_leaves", displayName: "Oak Leaves", placeBlock: "core:oak_leaves", icon: { source: oakLeaves, tint: "#5f8f3a" }, maxStack: 999 },
    { id: "core:short_grass", displayName: "Short Grass", placeBlock: "core:short_grass", icon: { source: shortGrass, tint: "#79a94b" }, maxStack: 999 },
    { id: "core:tall_grass", displayName: "Tall Grass", placeBlock: "core:tall_grass", icon: { source: tallGrassTop, tint: "#79a94b" }, maxStack: 999 },
  ],
  features: [
    { id: "core:oak_tree", kind: "tree", log: "core:oak_log", leaves: "core:oak_leaves", support: "core:grass", minHeight: 4, maxHeight: 6, canopyRadius: 2 },
    { id: "core:short_grass", kind: "plant", block: "core:short_grass" },
    { id: "core:tall_grass", kind: "plant", block: "core:tall_grass" },
  ],
  biomes: [
    {
      id: "core:plains", displayName: "Plains", features: [
        { feature: "core:oak_tree", chance: 0.75, spacing: 32 },
        { feature: "core:short_grass", chance: 0.18 },
        { feature: "core:tall_grass", chance: 0.025 },
      ],
      terrain: { baseHeight: 52, broadAmplitude: 6, detailAmplitude: 3, frequency: 0.008, surface: "core:grass", subsurface: "core:dirt", subsurfaceDepth: 3, stone: "core:stone" },
    },
    {
      id: "core:oak_forest", displayName: "Oak Forest", features: [
        { feature: "core:oak_tree", chance: 0.9, spacing: 9 },
        { feature: "core:short_grass", chance: 0.26 },
        { feature: "core:tall_grass", chance: 0.065 },
      ],
      terrain: { baseHeight: 56, broadAmplitude: 9, detailAmplitude: 4, frequency: 0.009, surface: "core:grass", subsurface: "core:dirt", subsurfaceDepth: 4, stone: "core:stone" },
    },
    {
      id: "core:stone_wasteland", displayName: "Stone Wasteland", features: [],
      terrain: { baseHeight: 62, broadAmplitude: 14, detailAmplitude: 6, frequency: 0.014, surface: "core:stone", subsurface: "core:stone", subsurfaceDepth: 1, stone: "core:stone" },
    },
  ],
};

export default module;
