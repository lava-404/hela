import { Scene } from "@babylonjs/core/scene";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Meshes/instancedMesh";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import "@babylonjs/core/Animations/animatable";
import "@babylonjs/loaders/glTF/2.0";

const cache = new WeakMap<Scene, Map<string, ReturnType<typeof LoadAssetContainerAsync>>>();
function load(scene: Scene, name: string) {
  const m = cache.get(scene) ?? new Map(); cache.set(scene, m);
  if (!m.has(name)) m.set(name, LoadAssetContainerAsync(`/models/${name}.glb`, scene));
  return m.get(name)! as ReturnType<typeof LoadAssetContainerAsync>;
}

export type Look = { shoe?: number[]; female?: boolean; hair?: string; skin?: number[]; shirt?: number[]; legs?: number[] };
const BASE = { shoe: [0.85, 0.82, 0.75], skin: [0.55, 0.27, 0.16], shirt: [0.9, 0.08, 0.28], legs: [0.04, 0.07, 0.2] };
/** Outfits are vertex colours. The original is kept so clothes can be changed back. */
export function recolor(parent: TransformNode, look: Look) {
  for (const mesh of parent.getChildMeshes() as Mesh[]) {
    const data = mesh.metadata?.original ?? mesh.getVerticesData?.("color"); if (!data) continue;
    if (!mesh.metadata?.original) { mesh.makeGeometryUnique(); mesh.metadata = { ...mesh.metadata, original: Float32Array.from(data) }; }
    const c = Float32Array.from(data), step = c.length / mesh.getTotalVertices();
    for (let i = 0; i < c.length; i += step)
      for (const k of ["skin", "shirt", "legs", "shoe"] as const)
        if (look[k] && BASE[k].every((v, j) => Math.abs(data[i + j] - v) < 0.03)) c.set(look[k]!, i);
    mesh.setVerticesData("color", c, true, step);
  }
}

export async function loadCharacter(scene: Scene, parent: TransformNode, look: Look = {}) {
  const [body, lib, hair] = await Promise.all([look.female ? "female" : "character", "anims", look.hair ?? "hair"].map(n => load(scene, n)));
  const rigs = [body, hair].map(r => {
    const root = r.instantiateModelsToScene(n => n, false).rootNodes[0] as TransformNode; root.parent = parent;
    return new Map(root.getDescendants(false).map(n => [n.name, n]));
  });
  if (look.shirt) recolor(parent, look);
  const clips: [string, AnimationGroup][] = [];
  for (const g of lib.animationGroups) {
    for (const nodes of rigs) {
      const c = g.clone(g.name, t => nodes.get(t.name) ?? t);
      c.start(true); c.setWeightForAllAnimatables(0); clips.push([g.name.replace("_Loop", ""), c]);
    }
  }
  const weight: Record<string, number> = {};
  return (state: "Idle" | "Walk" | "Sprint" | "Jump", dt: number) => {
    for (const name of ["Idle", "Walk", "Sprint", "Jump"]) {
      const w = weight[name] ?? 0;
      weight[name] = w + ((name === state ? 1 : 0) - w) * Math.min(1, dt * 10);
    }
    for (const [name, c] of clips) {
      c.setWeightForAllAnimatables(weight[name]);
    }
  };
}

export async function loadCar(scene: Scene, parent: TransformNode, model = "car") {
  const root = (await load(scene, model)).instantiateModelsToScene(n => n, false).rootNodes[0] as TransformNode;
  root.parent = parent; root.scaling.scaleInPlace(1.7);
  return root.getDescendants(false).filter((n): n is TransformNode => n.name.startsWith("wheel")).map(node => {
    node.rotationQuaternion = null;
    return { node, front: node.name.includes("front") };
  });
}
