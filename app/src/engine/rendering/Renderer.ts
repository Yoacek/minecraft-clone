import { Engine } from "@babylonjs/core/Engines/engine";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine";
import { WebGPUEngine } from "@babylonjs/core/Engines/webgpuEngine";
import { Scene } from "@babylonjs/core/scene";
import { UniversalCamera } from "@babylonjs/core/Cameras/universalCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData";
import { CreateLineSystem } from "@babylonjs/core/Meshes/Builders/linesBuilder";
import type { RuntimeContent } from "../../content/content";
import type { RenderLayer } from "../../content/types";
import type { Vec3 } from "../../shared/types";
import { columnKey, sectionKey, sectionOrigin, type ColumnCoord, type SectionCoord } from "../../world/chunks/coordinates";
import type { MeshGeometry, MeshingCatalog } from "../../world/meshing/meshSection";
import { buildTextureAtlas } from "./TextureAtlas";

export interface FrameEngine {
  beginFrame(): void;
  endFrame(): void;
}

export function renderEngineFrame(engine: FrameEngine, renderScene: () => void): void {
  engine.beginFrame();
  try { renderScene(); }
  finally { engine.endFrame(); }
}

export function configureOutlineOverlay(scene: Pick<Scene, "setRenderingAutoClearDepthStencil">, target: Pick<Mesh, "renderingGroupId">): void {
  target.renderingGroupId = 1; scene.setRenderingAutoClearDepthStencil(1, true, true, true);
}

async function createGraphicsEngine(canvas: HTMLCanvasElement): Promise<{ engine: AbstractEngine; backend: "WebGPU" | "WebGL 2" }> {
  try {
    if (await WebGPUEngine.IsSupportedAsync) {
      const engine = new WebGPUEngine(canvas, { antialias: true }); await engine.initAsync();
      return { engine, backend: "WebGPU" };
    }
  } catch (error) { console.warn("WebGPU initialization failed; using WebGL 2", error); }
  const engine = new Engine(canvas, true, { disableWebGL2Support: false });
  if (engine.webGLVersion < 2) { engine.dispose(); throw new Error("This game requires WebGPU or WebGL 2."); }
  return { engine, backend: "WebGL 2" };
}

export class Renderer {
  readonly engine: AbstractEngine;
  readonly scene: Scene;
  readonly camera: UniversalCamera;
  readonly backend: "WebGPU" | "WebGL 2";
  readonly meshingCatalog: MeshingCatalog;
  readonly #materials: Record<RenderLayer, StandardMaterial>;
  readonly #meshes = new Map<string, Mesh>();
  readonly #meshColumns = new Map<string, string>();
  readonly #target: Mesh;

  private constructor(engine: AbstractEngine, backend: "WebGPU" | "WebGL 2", scene: Scene, camera: UniversalCamera, catalog: MeshingCatalog, materials: Record<RenderLayer, StandardMaterial>, target: Mesh) {
    this.engine = engine; this.backend = backend; this.scene = scene; this.camera = camera; this.meshingCatalog = catalog; this.#materials = materials; this.#target = target;
  }

  static async create(canvas: HTMLCanvasElement, content: RuntimeContent): Promise<Renderer> {
    const { engine, backend } = await createGraphicsEngine(canvas);
    const scene = new Scene(engine); scene.clearColor = new Color4(0.48, 0.72, 0.95, 1); scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogColor = new Color3(0.48, 0.72, 0.95);
    const camera = new UniversalCamera("player-camera", new Vector3(0, 70, 0), scene); camera.minZ = 0.05; camera.fov = 1.25;
    const hemi = new HemisphericLight("sky", new Vector3(0, 1, 0), scene); hemi.intensity = 0.82; hemi.groundColor = new Color3(0.38, 0.42, 0.34);
    const sun = new DirectionalLight("sun", new Vector3(-0.5, -1, -0.4), scene); sun.intensity = 0.35;
    const atlas = await buildTextureAtlas(content, scene);
    const opaque = new StandardMaterial("blocks-opaque", scene); opaque.diffuseTexture = atlas.texture; opaque.specularColor = Color3.Black();
    const cutout = opaque.clone("blocks-cutout"); cutout.diffuseTexture = atlas.texture; cutout.useAlphaFromDiffuseTexture = true; cutout.transparencyMode = StandardMaterial.MATERIAL_ALPHATEST;
    cutout.backFaceCulling = false; cutout.twoSidedLighting = false;
    const transparent = opaque.clone("blocks-transparent"); transparent.diffuseTexture = atlas.texture; transparent.useAlphaFromDiffuseTexture = true; transparent.transparencyMode = StandardMaterial.MATERIAL_ALPHABLEND; transparent.alpha = 0.75;
    opaque.freeze(); cutout.freeze(); transparent.freeze();
    const p = (x: number, y: number, z: number) => new Vector3(x, y, z); const low = -0.502; const high = 0.502;
    const target = CreateLineSystem("block-target", { lines: [
      [p(low,low,low),p(high,low,low)],[p(high,low,low),p(high,low,high)],[p(high,low,high),p(low,low,high)],[p(low,low,high),p(low,low,low)],
      [p(low,high,low),p(high,high,low)],[p(high,high,low),p(high,high,high)],[p(high,high,high),p(low,high,high)],[p(low,high,high),p(low,high,low)],
      [p(low,low,low),p(low,high,low)],[p(high,low,low),p(high,high,low)],[p(high,low,high),p(high,high,high)],[p(low,low,high),p(low,high,high)],
    ] }, scene); target.color = Color3.White(); target.alpha = 0.9; target.isVisible = false; target.isPickable = false; configureOutlineOverlay(scene, target);
    const renderer = new Renderer(engine, backend, scene, camera, atlas.catalog, { opaque, cutout, transparent }, target);
    renderer.resize(); window.addEventListener("resize", () => renderer.resize()); return renderer;
  }
  upsertSection(coord: SectionCoord, layer: RenderLayer, geometry: MeshGeometry): void {
    const key = `${sectionKey(coord)}:${layer}`; this.#meshes.get(key)?.dispose(); this.#meshes.delete(key);
    if (geometry.indices.length === 0) return;
    const mesh = new Mesh(key, this.scene); const data = new VertexData(); data.positions = geometry.positions; data.normals = geometry.normals; data.uvs = geometry.uvs; data.indices = geometry.indices; data.applyToMesh(mesh, true);
    const origin = sectionOrigin(coord); mesh.position.set(origin.x, origin.y, origin.z); mesh.material = this.#materials[layer]; mesh.isPickable = false; mesh.freezeWorldMatrix();
    this.#meshes.set(key, mesh); this.#meshColumns.set(key, columnKey(coord));
  }
  removeSection(coord: SectionCoord): void { for (const layer of ["opaque", "cutout", "transparent"] as const) { const key = `${sectionKey(coord)}:${layer}`; this.#meshes.get(key)?.dispose(); this.#meshes.delete(key); this.#meshColumns.delete(key); } }
  removeColumn(coord: ColumnCoord): void { const key = columnKey(coord); for (const [meshKey, meshColumn] of this.#meshColumns) if (meshColumn === key) { this.#meshes.get(meshKey)?.dispose(); this.#meshes.delete(meshKey); this.#meshColumns.delete(meshKey); } }
  updateCamera(position: Vec3, yaw: number, pitch: number, renderDistance: number): void { this.camera.position.set(position.x, position.y, position.z); this.camera.rotation.set(pitch, yaw, 0); this.camera.maxZ = (renderDistance + 2) * 16; this.scene.fogStart = renderDistance * 10; this.scene.fogEnd = (renderDistance + 1) * 16; }
  setTarget(position?: Vec3): void { this.#target.isVisible = Boolean(position); if (position) this.#target.position.set(Math.floor(position.x) + 0.5, Math.floor(position.y) + 0.5, Math.floor(position.z) + 0.5); }
  render(): void { renderEngineFrame(this.engine, () => this.scene.render()); }
  resize(): void { this.engine.resize(); }
  get fps(): number { return this.engine.getFps(); }
  dispose(): void { this.scene.dispose(); this.engine.dispose(); }
}
