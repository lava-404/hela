import { Scene } from "@babylonjs/core/scene";
import { LoadAssetContainerAsync } from "@babylonjs/core/Loading/sceneLoader";
import { AnimationGroup } from "@babylonjs/core/Animations/animationGroup";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import "@babylonjs/core/Animations/animatable";
import "@babylonjs/loaders/glTF/2.0";

const cache = new WeakMap<Scene, Map<string, ReturnType<typeof LoadAssetContainerAsync>>>();
function load(scene: Scene, name: string) {
  const m = cache.get(scene) ?? new Map(); cache.set(scene, m);
  if (!m.has(name)) m.set(name, LoadAssetContainerAsync(`/models/${name}.glb`, scene));
  return m.get(name)! as ReturnType<typeof LoadAssetContainerAsync>;
}

export async function loadCharacter(scene: Scene, parent: TransformNode) {
  const [body, lib, hair] = await Promise.all(["character", "anims", "hair"].map(n => load(scene, n)));
  const rigs = [body, hair].map(r => {
    const root = r.instantiateModelsToScene(n => n, false).rootNodes[0] as TransformNode; root.parent = parent;
    return new Map(root.getDescendants(false).map(n => [n.name, n]));
  });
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

export async function loadCar(scene: Scene, parent: TransformNode) {
  const root = (await load(scene, "car")).instantiateModelsToScene(n => n, false).rootNodes[0] as TransformNode;
  root.parent = parent; root.scaling.scaleInPlace(1.7);
  return root.getDescendants(false).filter((n): n is TransformNode => n.name.startsWith("wheel")).map(node => {
    node.rotationQuaternion = null;
    return { node, front: node.name.includes("front") };
  });
}
