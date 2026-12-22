import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Color3 } from "@babylonjs/core/Maths/math.color";

export function createWorld(scene: Scene, solids: { x: number; z: number; w: number; d: number }[]) {
  // One source box per colour; everything static is a scaled instance of it.
  const sources = new Map<string, Mesh>(), details: InstancedMesh[] = [];
  const put = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, glow = false, detail = false) => {
    let src = sources.get(hex + glow);
    if (!src) {
      src = CreateBox(hex, { size: 1 }, scene);
      const m = new StandardMaterial(hex, scene), c = Color3.FromHexString(hex);
      m.diffuseColor = glow ? Color3.Black() : c; m.specularColor = Color3.Black();
      if (glow) m.emissiveColor = c;
      m.freeze(); src.material = m; src.position.y = -50; sources.set(hex + glow, src);
    }
    const i = src.createInstance("i");
    i.scaling.set(w, h, d); i.position.set(x, y, z);
    if (detail) details.push(i);
    return i;
  };

  put(152, 1, 200, -24, -0.5, 0, "#d9b48f");
  put(60, 0.04, 60, 0, 0.02, 0, "#c9a7b8");
  for (const s of [-1, 1]) {
    put(52, 0.04, 9, 0, 0.05, s * 21.5, "#3b3347");
    put(9, 0.04, 34, s * 21.5, 0.05, 0, "#3b3347");
  }
  for (let i = -15; i <= 15; i += 5) for (const s of [-1, 1]) {
    put(2.4, 0.02, 0.2, i, 0.09, s * 21.5, "#ffd166"); put(0.2, 0.02, 2.4, s * 21.5, 0.09, i, "#ffd166");
  }
  for (let k = -3.5; k <= 3.5; k += 1.4) for (const s of [-1, 1]) put(2.6, 0.02, 0.7, 0, 0.09, s * 21.5 + k, "#fff3e0");

  const hues = ["#f48fb1", "#80cbc4", "#ffd59e", "#b39ddb"], neon = ["#ff3d8b", "#35f2e8", "#ffe14d"];
  [[-9, -9], [9, -9], [-9, 9], [9, 9], [-36, -15], [-36, 12], [36, -14], [36, 15], [-10, 36], [13, 36]].forEach(([x, z], n) => {
    const h = 6 + (n * 7) % 9;
    put(10, h, 10, x, h / 2, z, hues[n % 4]);
    put(10.8, 0.5, 10.8, x, h, z, "#fff3e0");
    put(4, 1.4, 4, x - 2, h + 0.9, z + 1, hues[(n + 1) % 4], false, true);
    for (const s of [-1, 1]) {
      for (let y = 4.4; y < h - 1; y += 2.6) {
        for (let o = -3; o <= 3; o += 3) {
          const lit = (n + o + Math.round(y)) % 4 === 0;
          put(1.5, 1.4, 0.12, x + o, y, z + s * 5.02, lit ? "#ffdf8a" : "#355c7d", lit, true);
          put(0.12, 1.4, 1.5, x + s * 5.02, y, z + o, lit ? "#ffdf8a" : "#355c7d", lit, true);
        }
        put(9, 0.18, 1, x, y - 0.95, z + s * 5.4, "#fff3e0", false, true);
        put(9, 0.1, 0.1, x, y - 0.35, z + s * 5.85, "#4dd0e1", false, true);
      }
      put(1.8, 2.6, 0.15, x, 1.3, z + s * 5.03, "#263159");
      put(7, 0.25, 1.4, x, 2.9, z + s * 5.5, neon[n % 3]);
      put(5, 0.35, 0.15, x, 3.45, z + s * 5.1, neon[(n + 1) % 3], true);
    }
    solids.push({ x, z, w: 10, d: 10 });
  });

  for (let i = 0; i < 12; i++) {
    const x = -27.5 + (i % 6) * 11, z = i < 6 ? -28 : 28;
    for (let k = 0; k < 6; k++) put(0.5 - k * 0.04, 1.1, 0.5 - k * 0.04, x + k * k * 0.025, 0.5 + k, z, k % 2 ? "#8d5a4a" : "#a06a50");
    for (let k = 0; k < 6; k++) {
      const a = k * Math.PI / 3, l = put(3.2, 0.12, 0.8, x + 0.7 + Math.cos(a) * 1.4, 6, z - Math.sin(a) * 1.4, "#1f7a5c");
      l.rotation.set(0, a, -0.35);
    }
    solids.push({ x, z, w: 0.5, d: 0.5 });
  }
  for (const x of [-16, 16]) for (const z of [-27, -15, 15, 27]) {
    put(0.2, 5, 0.2, x, 2.5, z, "#4a3b5c"); put(0.8, 0.3, 0.8, x, 5.1, z, "#ffe6a8", true);
    solids.push({ x, z, w: 0.3, d: 0.3 });
  }
  for (const x of [-10, 10]) for (const z of [-16.2, 16.2]) {
    put(2.4, 0.2, 0.7, x, 0.55, z, "#ff8a5c", false, true); put(2.2, 0.5, 0.15, x, 0.25, z, "#4a3b5c", false, true);
    solids.push({ x, z, w: 2.4, d: 0.7 });
  }

  // Sea, promenade rail, drifting wave glints.
  put(48, 0.1, 200, 76, 0, 0, "#23868f");
  for (let z = -48; z <= 48; z += 4) put(0.2, 1, 0.2, 49, 0.5, z, "#fff3e0");
  put(0.15, 0.15, 96, 49, 1, 0, "#fff3e0");
  const waves = Array.from({ length: 60 }, (_, i) =>
    put(0.25, 0.04, 2 + (i % 4), 54 + (i * 7) % 40, 0.1, -60 + (i * 37) % 120, i % 3 ? "#7ff5ee" : "#ffb38a", true));

  // Gradient sky and a low sun.
  const sky = CreateSphere("sky", { diameter: 180, segments: 12, sideOrientation: Mesh.BACKSIDE, updatable: true }, scene);
  const pos = sky.getVerticesData(VertexBuffer.PositionKind)!, col: number[] = [];
  const low = Color3.FromHexString("#ff9a76"), high = Color3.FromHexString("#3b2a78");
  for (let i = 1; i < pos.length; i += 3) { const c = Color3.Lerp(low, high, Math.min(1, Math.max(0, pos[i] / 55))); col.push(c.r, c.g, c.b, 1); }
  sky.setVerticesData(VertexBuffer.ColorKind, col);
  const sm = new StandardMaterial("sky", scene); sm.disableLighting = true; sm.emissiveColor = Color3.White();
  sky.material = sm; sky.applyFog = false; sky.infiniteDistance = true;
  const sun = CreateSphere("sun", { diameter: 14, segments: 12 }, scene);
  const um = new StandardMaterial("sunm", scene); um.disableLighting = true; um.emissiveColor = Color3.FromHexString("#ffd27a");
  sun.material = um; sun.applyFog = false; sun.infiniteDistance = true; sun.position.set(84, 11, 14);

  return {
    update(t: number) { for (let i = 0; i < waves.length; i++) { const w = waves[i]; w.position.x = 54 + ((i * 7 + t * 1.5) % 40); w.scaling.x = 0.15 + 0.2 * Math.abs(Math.sin(t + i)); } },
    setDetail(on: boolean) { for (const d of details) d.setEnabled(on); },
  };
}
