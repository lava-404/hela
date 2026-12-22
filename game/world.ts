import { Scene } from "@babylonjs/core/scene";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateGround } from "@babylonjs/core/Meshes/Builders/groundBuilder";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import "@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent";
import "@babylonjs/core/Layers/effectLayerSceneComponent";

export function createWorld(scene: Scene, solids: { x: number; z: number; w: number; d: number }[]) {
  const fill = new HemisphericLight("fill", new Vector3(0, 1, 0), scene);
  fill.diffuse = new Color3(0.6, 0.52, 0.8); fill.groundColor = new Color3(0.38, 0.22, 0.3); fill.intensity = 0.85;
  const sunlight = new DirectionalLight("low-sun", new Vector3(-0.75, -0.55, -0.35), scene);
  sunlight.position.set(60, 45, 28); sunlight.diffuse = new Color3(1, 0.62, 0.38); sunlight.intensity = 0.95;

  const mats = new Map<string, StandardMaterial>(), parts = new Map<string, Mesh[]>();
  const mat = (hex: string, glow = false) => {
    let m = mats.get(hex + glow);
    if (!m) {
      m = new StandardMaterial(hex + glow, scene); const c = Color3.FromHexString(hex);
      m.diffuseColor = glow ? Color3.Black() : c; m.specularColor = new Color3(0.08, 0.06, 0.05);
      if (glow) m.emissiveColor = c;
      mats.set(hex + glow, m);
    }
    return m;
  };
  // Parts are collected per material and merged once, keeping draw calls low.
  const add = (m: Mesh, x: number, y: number, z: number, hex: string, glow = false) => {
    m.position.set(x, y, z); m.material = mat(hex, glow);
    const k = hex + glow; if (!parts.has(k)) parts.set(k, []); parts.get(k)!.push(m);
    return m;
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, glow = false) =>
    add(CreateBox("p", { width: w, height: h, depth: d }, scene), x, y, z, hex, glow);
  const cyl = (dia: number, h: number, x: number, y: number, z: number, hex: string, glow = false, top = dia) =>
    add(CreateCylinder("p", { diameterBottom: dia, diameterTop: top, height: h, tessellation: 16 }, scene), x, y, z, hex, glow);
  /** Block with rounded Art Deco corners. */
  const slab = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, r = 1.5, glow = false) => {
    box(w - 2 * r, h, d, x, y, z, hex, glow); box(w, h, d - 2 * r, x, y, z, hex, glow);
    for (const a of [-1, 1]) for (const b of [-1, 1]) cyl(2 * r, h, x + a * (w / 2 - r), y, z + b * (d / 2 - r), hex, glow);
  };
  const ring = (dia: number, x: number, y: number, z: number, hex: string) =>
    add(CreateTorus("p", { diameter: dia, thickness: 0.18, tessellation: 24 }, scene), x, y, z, hex, true);
  const faces = (fn: (s: number) => void) => { fn(-1); fn(1); };
  const GLASS = "#2b5d7c", CREAM = "#fff0dc", DARK = "#2c2148", PINK = "#ff3d8b", CYAN = "#35f2e8", PURPLE = "#b45cff";

  const hotel = (x: number, z: number, wall: string, neon: string, floors: number) => {
    slab(10, 3, 10, x, 1.5, z, CREAM);
    for (let f = 0; f < floors; f++) {
      const y = 3 + f * 2.4;
      slab(8.4, 2.4, 8.4, x, y + 1.2, z, f % 2 ? GLASS : wall, 1.8);
      slab(10, 0.22, 10, x, y + 0.1, z, CREAM, 2.4);
      faces(s => { box(6, 0.08, 0.08, x, y + 1, z + s * 5, DARK); box(0.08, 0.08, 6, x + s * 5, y + 1, z, DARK); });
    }
    const top = 3 + floors * 2.4;
    slab(9, 0.5, 9, x, top + 0.25, z, wall, 2); cyl(4, 2, x, top + 1.5, z, CREAM); cyl(4.6, 1.2, x, top + 3.1, z, neon, false, 0.2);
    faces(s => { box(0.7, top + 1.5, 0.5, x, (top + 1.5) / 2, z + s * 5, wall); box(0.14, top - 1, 0.12, x, top / 2 + 1, z + s * 5.3, neon, true);
      box(3.6, 2.3, 0.2, x - 2.3, 1.15, z + s * 5, "#c9825c", true); box(3, 0.25, 1.8, x + 2, 2.8, z + s * 5.4, neon); });
  };
  const deco = (x: number, z: number, wall: string, trim: string) => {
    [[10, 6, 0], [8, 3.4, 6], [5.5, 2.4, 9.4]].forEach(([s, h, y]) => { slab(s, h, s, x, y + h / 2, z, wall, 1.2); slab(s + 0.3, 0.25, s + 0.3, x, y + h, z, trim, 1.3); });
    faces(s => {
      [-0.9, 0, 0.9].forEach((o, i) => { const h = i === 1 ? 13.5 : 12.4; box(0.4, h, 0.5, x + o, h / 2, z + s * 5.1, trim); box(0.4, h, 0.5, x + s * 5.1, h / 2, z + o, trim); });
      for (const y of [2.6, 4.9]) for (const o of [-3, 3]) {
        box(2.6, 1.3, 0.2, x + o, y, z + s * 5, GLASS); box(3, 0.18, 0.7, x + o, y + 0.8, z + s * 5.2, CREAM);
        box(0.2, 1.3, 2.6, x + s * 5, y, z + o, GLASS); box(0.7, 0.18, 3, x + s * 5.2, y + 0.8, z + o, CREAM);
      }
      box(2, 2, 0.3, x + 3, 1, z + s * 5, DARK); ring(1.6, x, 8, z + s * 4.1, PINK).rotation.x = Math.PI / 2;
    });
  };
  const shops = (x: number, z: number, wall: string, awn: string, neon: string) => {
    slab(10, 4.6, 10, x, 2.3, z, wall, 0.8); slab(10.3, 0.4, 10.3, x, 4.7, z, CREAM, 0.9);
    faces(s => {
      box(8.4, 2.2, 0.2, x, 1.3, z + s * 5, "#c9825c", true);
      for (const o of [-4.2, -1.4, 1.4, 4.2]) box(0.3, 2.6, 0.35, x + o, 1.3, z + s * 5.05, DARK);
      for (let o = -4; o <= 4; o += 1) box(1, 0.12, 1.7, x + o, 2.8, z + s * 5.6, o % 2 ? CREAM : awn).rotation.x = s * 0.35;
      box(6, 1.3, 0.3, x, 4, z + s * 5.1, DARK); box(5, 0.18, 0.1, x, 4.25, z + s * 5.3, neon, true); box(3.6, 0.18, 0.1, x, 3.75, z + s * 5.3, CYAN, true);
      box(0.2, 2.2, 8.4, x + s * 5, 1.3, z, GLASS);
    });
    cyl(2.2, 1.6, x + 2, 5.7, z - 2, "#c98a6a"); box(3, 1, 2, x - 2, 5.4, z + 2, DARK);
  };
  const club = (x: number, z: number) => {
    slab(10, 5, 10, x, 2.5, z, "#4b2a70", 3.5);
    cyl(7, 4, x, 7, z, "#6b3a94"); cyl(5, 1, x, 9.5, z, DARK);
    [[9, 5.2, PINK], [7.4, 7, CYAN], [7.4, 9, PURPLE], [5.2, 10, PINK]].forEach(([d, y, c]) => ring(d as number, x, y as number, z, c as string));
    faces(s => { box(6, 0.8, 1.6, x, 3.4, z + s * 5.4, DARK); box(6.1, 0.14, 1.7, x, 3.05, z + s * 5.4, "#ffe14d", true); box(3, 2.6, 0.2, x, 1.3, z + s * 5, PINK, true);
      box(0.5, 6, 0.5, x + s * 4, 5.5, z + s * 4, CYAN, true); });
  };

  hotel(-9, -9, "#ff9eb5", PINK, 4); shops(9, -9, "#8fd8cf", "#ff5c8a", PINK); deco(-9, 9, "#ffd3a1", "#3fb8af"); club(9, 9);
  deco(-36, -15, "#c7b3f0", CREAM); shops(-36, 12, "#ffb38a", "#3fb8af", PURPLE); hotel(36, -14, "#9fe0d6", CYAN, 3);
  hotel(36, 15, "#ffc2a8", PURPLE, 5); shops(-10, 36, "#f7e39b", "#b45cff", CYAN); deco(13, 36, "#ff9eb5", CREAM);
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9], [-36, -15], [-36, 12], [36, -14], [36, 15], [-10, 36], [13, 36]]) solids.push({ x, z, w: 10, d: 10 });
  // One landmark per building so repeats of a type read differently.
  box(7, 2.4, 0.3, -36, 7, 12, DARK); box(6, 0.35, 0.5, -36, 7.5, 12, "#ffe14d", true); box(4.5, 0.35, 0.5, -36, 6.6, 12, CYAN, true);
  ring(4, -10, 7.4, 36, PINK).rotation.x = Math.PI / 2; cyl(0.3, 2.6, -10, 5.8, 36, DARK);
  cyl(3, 2.4, -34, 14, -15, "#8d5a4a"); cyl(3.4, 1.2, -34, 15.8, -15, DARK, false, 0.2);
  for (const o of [-2.6, 2.6]) { cyl(0.12, 2, 36 + o, 13, -14, CREAM); cyl(2.6, 0.7, 36 + o, 14.2, -14, o < 0 ? "#ff5c8a" : "#ffd166", false, 0.1); }
  box(0.5, 9, 2.2, 41.3, 11, 15, DARK); for (let y = 8; y < 15; y += 1.4) box(0.6, 0.6, 1.4, 41.4, y, 15, PURPLE, true);
  cyl(1.6, 5, 13, 14, 36, CREAM, false, 0.2); ring(2.4, 13, 13, 36, CYAN);
  // Skyline beyond the playable area.
  for (let i = 0; i < 11; i++) {
    const x = i < 6 ? -62 - (i % 3) * 7 : -40 + (i - 6) * 17, z = i < 6 ? -40 + i * 16 : (i % 2 ? 62 : -64), h = 16 + (i * 11) % 17;
    slab(9, h, 9, x, h / 2, z, ["#7a5a9e", "#a2688f", "#5f5f9a"][i % 3], 2); slab(6, 4, 6, x, h + 2, z, "#8a6aa8");
    for (let y = 4; y < h; y += 4) slab(9.15, 0.3, 9.15, x, y, z, "#ffd9a0", 2, true);
    cyl(0.4, 5, x, h + 6, z, PINK, true);
  }

  // Kerbs, parking bays, the promenade spur road and street furniture.
  for (const s of [-1, 1]) { box(52.8, 0.22, 0.35, 0, 0.11, s * 26.2, CREAM); box(34, 0.22, 0.35, 0, 0.11, s * 16.8, CREAM); box(0.35, 0.22, 34, s * 16.8, 0.11, 0, CREAM); }
  for (let x = -12; x <= 12; x += 4) box(0.15, 0.02, 3, x, 0.1, -19, CREAM);
  for (let x = 28; x < 44; x += 4) box(2, 0.02, 0.2, x, 0.11, 0, "#ffd166");
  const pole = (x: number, z: number, h: number) => { cyl(0.22, h, x, h / 2, z, DARK); solids.push({ x, z, w: 0.3, d: 0.3 }); };
  for (const x of [-16, 16]) for (const z of [-27, -15, 15, 27]) { pole(x, z, 5); box(1.2, 0.15, 0.3, x, 5, z, DARK); add(CreateSphere("p", { diameter: 0.55, segments: 6 }, scene), x + 0.5, 4.8, z, "#ffe6a8", true); }
  for (const x of [-27, 27]) for (const z of [-16, 16]) { pole(x, z, 4.2); box(0.45, 1.3, 0.45, x, 4.6, z, DARK); ["#ff5050", "#ffd23f", "#48f08b"].forEach((c, i) => box(0.25, 0.25, 0.5, x, 5 - i * 0.4, z, c, i === 2)); }
  for (const x of [-10, 10]) for (const z of [-16.2, 16.2]) { box(2.4, 0.15, 0.7, x, 0.55, z, "#ff8a5c"); box(2.4, 0.6, 0.12, x, 0.95, z + Math.sign(z) * -0.35, "#ff8a5c"); box(2, 0.5, 0.5, x, 0.25, z, DARK); cyl(0.7, 1, x + 2, 0.5, z, "#3fb8af"); solids.push({ x: x + 0.5, z, w: 3.6, d: 0.8 }); }
  pole(-22, -27.5, 3); box(3, 0.15, 1.4, -20.6, 2.8, -27.8, CYAN); box(3, 1.8, 0.1, -20.6, 1.3, -28.4, GLASS); solids.push({ x: -20.6, z: -28.4, w: 3, d: 0.3 }); pole(25, -4.8, 2.6); box(1.8, 0.8, 0.12, 25, 2.8, -4.8, "#1f7a5c"); box(1.3, 0.12, 0.16, 25, 2.8, -4.8, CREAM, true);
  for (let z = -48; z <= 48; z += 3) cyl(0.18, 1.1, 48.4, 0.55, z, CREAM);
  box(0.2, 0.16, 96, 48.4, 1.15, 0, CREAM); box(0.1, 0.1, 96, 48.4, 0.7, 0, CYAN, true); box(1, 0.3, 96, 51.6, 0.1, 0, "#b98d78"); box(1.4, 0.04, 200, 55.6, 0.09, 0, "#f4fff8", true);

  const palm = (x: number, z: number) => {
    for (let k = 0; k < 7; k++) cyl(0.55 - k * 0.03, 1.02, x + k * k * 0.02, 0.5 + k, z, k % 2 ? "#8d5a4a" : "#a9705a", false, 0.45 - k * 0.03);
    for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      for (let j = 0; j < 2; j++) { const d = 0.9 + j * 1.5, l = box(1.7, 0.08, 0.9 - j * 0.45, x + 0.72 + Math.cos(a) * d, 7.2 - j * 0.55, z - Math.sin(a) * d, j ? "#2f9e6b" : "#1f7a5c"); l.rotation.set(0, a, j ? -0.55 : 0.1); }
    }
    solids.push({ x, z, w: 0.5, d: 0.5 });
  };
  for (let i = 0; i < 12; i++) palm(-27.5 + (i % 6) * 11, i < 6 ? -28 : 28);
  for (const z of [-36, -24, -12, -6.5, 6.5, 22, 34, 44]) palm(45, z);

  const casters: Mesh[] = [];
  parts.forEach((list, k) => {
    const m = Mesh.MergeMeshes(list, true, true)!; m.freezeWorldMatrix(); m.receiveShadows = true;
    if (k.endsWith("false")) casters.push(m);
  });

  // Speckled ground so large surfaces are not flat colour.
  const ground = (name: string, w: number, d: number, x: number, y: number, z: number, hex: string) => {
    const g = CreateGround(name, { width: w, height: d }, scene), t = new DynamicTexture(name, 128, scene, true), c = t.getContext();
    c.fillStyle = hex; c.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) { c.fillStyle = i % 2 ? "rgba(255,255,255,.09)" : "rgba(0,0,0,.1)"; c.fillRect((i * 53) % 128, (i * 97 + i * i) % 128, 2, 2); }
    t.update(); t.uScale = w / 6; t.vScale = d / 6;
    const m = new StandardMaterial(name, scene); m.diffuseTexture = t; m.specularColor = Color3.Black(); g.material = m;
    g.position.set(x, y, z); g.receiveShadows = true;
  };
  ground("sand", 152, 200, -24, 0, 0, "#dcae88"); ground("walk", 60, 60, 0, 0.02, 0, "#c79bb0"); ground("boards", 9, 100, 46.5, 0.03, 0, "#b97f72");
  for (const s of [-1, 1]) { ground("road" + s, 52, 9, 0, 0.05 + s * 0.001, s * 21.5, "#382f46"); ground("side" + s, 9, 34, s * 21.5, 0.055, 0, "#382f46"); }
  ground("spur", 18, 8, 35, 0.06, 0, "#382f46");
  for (const s of [-1, 1]) for (let i = -15; i <= 15; i += 5) { box(2.4, 0.02, 0.2, i, 0.1, s * 21.5, "#ffd166").material = mat("#ffd166"); box(0.2, 0.02, 2.4, s * 21.5, 0.1, i, "#ffd166"); }
  for (let k = -3.5; k <= 3.5; k += 1.4) for (const s of [-1, 1]) box(2.6, 0.02, 0.7, 0, 0.1, s * 21.5 + k, CREAM);

  // Sea: vertex waves, turquoise near shore fading to deep blue, sun glint from specular.
  const sea = CreateGround("sea", { width: 50, height: 200, subdivisions: 48, updatable: true }, scene);
  sea.position.set(77, 0.25, 0);
  const p = sea.getVerticesData(VertexBuffer.PositionKind)!, n = sea.getVerticesData(VertexBuffer.NormalKind)!, cols: number[] = [];
  const near = Color3.FromHexString("#38e0cf"), far = Color3.FromHexString("#14517a");
  for (let i = 0; i < p.length; i += 3) { const c = Color3.Lerp(near, far, (p[i] + 25) / 45); cols.push(c.r, c.g, c.b, 1); }
  sea.setVerticesData(VertexBuffer.ColorKind, cols);
  const water = new StandardMaterial("water", scene); water.specularColor = new Color3(1, 0.6, 0.35); water.specularPower = 48; water.emissiveColor = new Color3(0.02, 0.1, 0.12); sea.material = water;
  const waves = (t: number) => {
    for (let i = 0; i < p.length; i += 3) {
      const a = p[i] * 0.55 + t * 1.6, b = p[i + 2] * 0.4 + p[i] * 0.2 + t;
      p[i + 1] = Math.sin(a) * 0.09 + Math.sin(b) * 0.07;
      const dx = Math.cos(a) * 0.12 + Math.cos(b) * 0.03, dz = Math.cos(b) * 0.06, l = Math.hypot(dx, 1, dz);
      n[i] = -dx / l; n[i + 1] = 1 / l; n[i + 2] = -dz / l;
    }
    sea.updateVerticesData(VertexBuffer.PositionKind, p); sea.updateVerticesData(VertexBuffer.NormalKind, n);
  };
  waves(0);

  const sky = CreateSphere("sky", { diameter: 180, segments: 16, sideOrientation: Mesh.BACKSIDE, updatable: true }, scene);
  const sp = sky.getVerticesData(VertexBuffer.PositionKind)!, sc: number[] = [];
  const stops = ["#ffb070", "#ff6f91", "#7a3f9d", "#231d57"].map(h => Color3.FromHexString(h));
  for (let i = 1; i < sp.length; i += 3) { const v = Math.min(2.999, Math.max(0, sp[i] / 20)), k = Math.floor(v), c = Color3.Lerp(stops[k], stops[k + 1], v - k); sc.push(c.r, c.g, c.b, 1); }
  sky.setVerticesData(VertexBuffer.ColorKind, sc);
  const sm = new StandardMaterial("sky", scene); sm.disableLighting = true; sm.emissiveColor = Color3.White(); sky.material = sm; sky.applyFog = false; sky.infiniteDistance = true;
  const sun = CreateSphere("sun", { diameter: 13, segments: 16 }, scene);
  const um = new StandardMaterial("sunm", scene); um.disableLighting = true; um.emissiveColor = Color3.FromHexString("#ffd27a"); sun.material = um;
  sun.applyFog = false; sun.infiniteDistance = true; sun.position.set(82, 12, 30);

  let shadows: ShadowGenerator | null = null, glow: GlowLayer | null = null, moving = true;
  const actors: AbstractMesh[] = [];
  return {
    addCaster(m: AbstractMesh) { actors.push(m); shadows?.addShadowCaster(m, false); },
    update(t: number) { if (moving) waves(t); },
    setQuality(q: "low" | "medium" | "high") {
      moving = q !== "low"; shadows?.dispose(); glow?.dispose(); shadows = null; glow = null;
      if (q === "low") return;
      shadows = new ShadowGenerator(q === "high" ? 2048 : 1024, sunlight);
      shadows.usePercentageCloserFiltering = true; shadows.bias = 0.002; shadows.darkness = 0.25;
      for (const m of [...casters, ...actors]) shadows.addShadowCaster(m, false);
      glow = new GlowLayer("glow", scene, { blurKernelSize: q === "high" ? 32 : 16 }); glow.intensity = 0.3; glow.addExcludedMesh(sky);
    },
  };
}
