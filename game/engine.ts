import { Engine as B } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { CreateTorus } from "@babylonjs/core/Meshes/Builders/torusBuilder";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";
import "@babylonjs/core/Meshes/instancedMesh";
import { createWorld } from "./world";
import { createAudio } from "./audio";
import { createStory, MISSIONS, NPCS, type Panel } from "./story";
import { createLife } from "./life";
import { createSniper } from "./sniper";
import { item } from "./economy";
import { recolor } from "./models";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder";
import { createMap, type Mark } from "./map";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { loadCar, loadCharacter } from "./models";

export type Quality = "low" | "medium" | "high";
export type Engine = { choose(id: string): void; journal(): void; reset(): void; setPaused(p: boolean): void; setQuality(q: Quality): void; dispose(): void };
type Box = { x: number; z: number; w: number; d: number };
const LIMIT = 48;

export function createGame(root: HTMLElement, canvas: HTMLCanvasElement, stats: HTMLElement, quality: Quality,
  on: { paused(p: boolean): void; driving(d: boolean): void; panel(p: Panel | null): void }): Engine {
  const engine = new B(canvas, quality !== "low");
  const scene = new Scene(engine);
  scene.clearColor = new Color4(1, 0.56, 0.5, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogColor = new Color3(0.93, 0.5, 0.55);
  scene.fogStart = 60; scene.fogEnd = 160;
  const camera = new FreeCamera("cam", new Vector3(0, 5, -10), scene);

  const mats = new Map<string, StandardMaterial>();
  const mat = (hex: string) => {
    let m = mats.get(hex);
    if (!m) { m = new StandardMaterial(hex, scene); m.diffuseColor = Color3.FromHexString(hex); m.specularColor = Color3.Black(); mats.set(hex, m); }
    return m;
  };
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, parent?: TransformNode) => {
    const m = CreateBox("b", { width: w, height: h, depth: d }, scene);
    m.position.set(x, y, z); m.material = mat(hex); if (parent) m.parent = parent;
    return m;
  };

  const solids: Box[] = [];
  const world = createWorld(scene, solids), audio = createAudio();
  const player = new TransformNode("player", scene); player.position.set(0, 0, -28);
  const car = new TransformNode("car", scene); car.position.set(5, 0, -23.5); car.rotation.y = Math.PI / 2;
  let wheels: Awaited<ReturnType<typeof loadCar>> = [], animate: Awaited<ReturnType<typeof loadCharacter>> | null = null, spin = 0;
  const failed = () => { stats.hidden = false; stats.textContent = "A model failed to load. Reload the page."; };
    loadCharacter(scene, player).then(a => { animate = a; dress(); player.getChildMeshes().forEach(m => world.addCaster(m)); }, failed);
  const tail = new StandardMaterial("tail", scene); tail.diffuseColor = Color3.Black();
  for (const x of [-0.6, 0.6]) box(0.35, 0.12, 0.06, x, 0.85, -2.2, "#000000", car).material = tail;
  mats.forEach(m => m.freeze());
  const prompt = root.querySelector<HTMLElement>(".prompt")!, flash = root.querySelector<HTMLElement>(".flash")!;
  let steer = 0, clock = 0, cooldown = 0;
  const fade = () => flash.animate([{ opacity: 0.8 }, { opacity: 0 }], { duration: 350 });

  const hit = (x: number, z: number, r: number) => {
    if (Math.abs(x) > LIMIT || Math.abs(z) > LIMIT) return true;
    for (const b of solids) if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) return true;
    return false;
  };
  const nearCar = (x: number, z: number, r: number) => {
    const dx = x - car.position.x, dz = z - car.position.z, s = Math.sin(car.rotation.y), c = Math.cos(car.rotation.y);
    return Math.abs(dx * c - dz * s) < 1.1 + r && Math.abs(dx * s + dz * c) < 2.2 + r;
  };

  const keys = new Set<string>();
  let driving = false, paused = false, speed = 0, vy = 0, yaw = 0, pitch = 0.22, jx = 0, jy = 0, stickId = -1, lookId = -1, lx = 0, ly = 0;
  const clear = () => { keys.clear(); jx = jy = 0; stickId = lookId = -1; knob.style.transform = ""; };
  const setPaused = (p: boolean) => { paused = p; audio.mute(p); clear(); if (p && document.pointerLockElement) document.exitPointerLock(); on.paused(p); };
  const use = () => {
    if (briefing) return;
    if (story.current()?.kind === "snipe" && !driving && dist(...story.current()!.at!) < 6) { sniper.enter(); return; }
    const act = action(); if (act) { act.run(); if (story.current()?.kind === "snipe") requestAnimationFrame(() => sniper.enter()); return; }
    if (!driving) {
      if (Math.hypot(player.position.x - car.position.x, player.position.z - car.position.z) > 4) return;
      driving = true; player.setEnabled(false); orbit = 0; pitch = 0.3;
    } else {
      if (Math.abs(speed) > 2) return;
      const a = car.rotation.y;
      for (const [f, s] of [[0, -2.2], [0, 2.2], [-3.4, 0], [3.4, 0]]) {
        const x = car.position.x + Math.sin(a) * f + Math.cos(a) * s, z = car.position.z + Math.cos(a) * f - Math.sin(a) * s;
        if (hit(x, z, 0.45)) continue;
        player.position.set(x, 0, z); player.setEnabled(true); driving = false; speed = 0; yaw = car.rotation.y; pitch = 0.22; break;
      }
    }
    fade(); on.driving(driving);
    if (driving && story.current()?.kind === "enterCar") story.advance();
  };

  const life = createLife(scene), mission = MISSIONS[0];
  const looks = [{ hair: "buzz", skin: [0.3, 0.14, 0.07], shirt: [0.02, 0.45, 0.4], legs: [0.6, 0.55, 0.45] }, { female: true, hair: "buns", shirt: [0.9, 0.45, 0.05] },
    { hair: "hair", skin: [0.25, 0.11, 0.05], shirt: [0.95, 0.75, 0.05] }, { female: true, hair: "long", skin: [0.75, 0.45, 0.3], shirt: [0.3, 0.1, 0.7] }, { hair: "buzz", shirt: [0.75, 0.75, 0.7], legs: [0.1, 0.2, 0.3] }, { female: true, hair: "buns", skin: [0.4, 0.2, 0.1], shirt: [0.05, 0.05, 0.06], legs: [0.3, 0.02, 0.1] }];
  const people = NPCS.map((n, i) => {
    const node = new TransformNode(n.id, scene); node.position.set(n.at[0], 0, n.at[1]);
    const p = { ...n, node, anim: null as Awaited<ReturnType<typeof loadCharacter>> | null };
    loadCharacter(scene, node, looks[i]).then(a => { p.anim = a; }, failed);
    return p;
  });
  scene.meshes.forEach(m => { if (m.receiveShadows) m.metadata = { wall: true }; });
  const roster = ["Lena Ortiz", "Marcus Bell", "Priya Shah", "Noah Kim"];
  const sniper = createSniper(scene, root, [...people.map(n => ({ id: n.id, name: n.name, node: n.node, role: "friend" as const })), ...life.peds.map((node, i) => ({ id: "ped" + i, name: roster[i], node, role: "civilian" as const }))], {
    result: r => { const p = story.shot(r); if (p) setTimeout(() => { sniper.close(); show(p); }, 1600); },
    gear: () => story.gear(), spend: () => story.spendRound(),
    empty: () => story.outOfAmmo(),
    sound: k => (k === "shot" ? audio.shot() : k === "click" ? audio.beep() : audio.chime(k === "head")),
  });
  const gunKey = (code: string) => {
    if (code === "KeyM") showMap(!map.open);
    else if (code === "Aim") sniper.toggle(); else if (code === "Fire") sniper.fire(); else if (code === "KeyR") sniper.reload();
    else if (code === "ZoomIn") sniper.zoom(1); else if (code === "ZoomOut") sniper.zoom(-1); else return false;
    return true;
  };
  // Shops: a storefront with its name, and a parking-friendly spot in front.
  const SHOPS = [["dealer", "COASTLINE MOTORS", -30, -34, "#ff3d8b"], ["arms", "HARBOR OUTFITTERS", -41, -2, "#4b7a3a"], ["clothes", "PASTEL THREADS", -41, 28, "#8a4fd0"]] as const;
  for (const [id, name, x, z, color] of SHOPS) {
    const hx = x - 4.5;
    box(3.6, 3.6, 7, hx, 1.8, z, "#fff0dc"); box(3.9, 0.3, 7.3, hx, 3.7, z, color); box(1.2, 0.2, 7.3, hx + 2.3, 2.7, z, color); box(0.1, 2.2, 4.5, hx + 1.83, 1.2, z, "#355c7d");
    const sign = CreatePlane(id, { width: 7, height: 1.1 }, scene), tex = new DynamicTexture(id, { width: 448, height: 70 }, scene, true);
    tex.drawText(name, null, 48, "bold 34px Arial", "#ffffff", color);
    const sm = new StandardMaterial(id, scene); sm.disableLighting = true; sm.emissiveTexture = tex; sign.material = sm; sign.position.set(hx + 1.9, 4.5, z); sign.rotation.y = -Math.PI / 2;
    solids.push({ x: hx + 0.6, z, w: 4.8, d: 7.3 });
  }
  // Previews and owned items appear in the world.
  const display = new TransformNode("display", scene); display.position.set(-29, 0, -28);
  const hat = new TransformNode("hat", scene); hat.parent = player;
  const brim = box(0.42, 0.04, 0.42, 0, 1.76, 0.03, "#ffffff", hat), crown = box(0.27, 0.16, 0.27, 0, 1.84, 0, "#ffffff", hat);
  const hatMat = new StandardMaterial("hatm", scene); brim.material = crown.material = hatMat;
  let carId = "", shownCar = "", spec = item("coupe")!.car!;
  const carModel = async (node: TransformNode, model: string) => {
    const old = node.getChildren(c => c.name === "__root__");
    const w = await loadCar(scene, node, model); old.forEach(c => c.dispose()); return w;
  };
  const dress = (preview?: string) => {
    const worn = { ...story.inv().worn }, p = preview ? item(preview) : undefined;
    if (p?.wear) worn[p.wear.slot] = p.id;
    const c = (slot: string) => (worn[slot] ? item(worn[slot])!.wear!.color : undefined);
    recolor(player, { shirt: c("shirt") ?? [0.9, 0.08, 0.28], legs: c("legs") ?? [0.04, 0.07, 0.2], shoe: c("shoe") ?? [0.85, 0.82, 0.75] });
    const h = c("hat"); hat.setEnabled(!!h); if (h) hatMat.diffuseColor.set(h[0], h[1], h[2]);
    sniper.preview(p?.rifle ? { ...p.rifle, at: player.position } : null);
    const shown = p?.car ? p.car.model : "";
    if (shown !== shownCar) { shownCar = shown; if (shown) void carModel(display, shown).then(() => display.setEnabled(true)); else display.setEnabled(false); }
  };
  const apply = () => {
    const id = story.inv().car; spec = item(id)!.car!; sniper.load();
    if (id !== carId) { const retrieved = carId !== ""; carId = id; void carModel(car, spec.model).then(w => { wheels = w; car.getChildMeshes().forEach(m => world.addCaster(m)); }); if (retrieved) { car.position.set(-25, 0, -36); car.rotation.y = Math.PI / 2; speed = 0; } }
    dress();
  };
  const atShop = () => SHOPS.find(s => dist(s[2], s[3]) < 4.5 && Math.abs(speed) < 2);
  const touching = new Set<TransformNode>();

  const marker = CreateCylinder("marker", { diameter: 1.2, height: 9, cap: 0, tessellation: 20, sideOrientation: 2 }, scene);
  const beam = new StandardMaterial("beam", scene); beam.disableLighting = true; beam.emissiveColor = new Color3(1, 0.85, 0.2); beam.alpha = 0.28; marker.material = beam;
  const $ = (c: string) => root.querySelector<HTMLElement>(c)!;
  const ui = { title: $(".title"), goal: $(".goal"), cash: $(".cash"), arrow: $(".arrow"), dist: $(".dist"), way: $(".way"), toast: $(".toast") };
  const text = (el: HTMLElement, v: string) => { if (el.textContent !== v) el.textContent = v; };
  let toastTime = 0, briefing = false, pulsed = "";
  const toast = (v: string) => { ui.toast.textContent = toastTime > 0 && ui.toast.textContent ? `${ui.toast.textContent}\n${v}` : v; toastTime = 6; };
  let store: Storage | null = null; try { store = localStorage; } catch { /* blocked */ }
  const story = createStory(store ?? { getItem: () => null, setItem: () => {} }, toast); story.resume();
  const show = (p: Panel | null) => { briefing = !!p; on.panel(p); dress(p?.preview); if (p) { keys.clear(); if (document.pointerLockElement) document.exitPointerLock(); } };
  const choose = (id: string) => {
    if (id.startsWith("accept")) { sniper.rearm(); dest = null; }
    show(story.choose(id));
    if (id.startsWith("equip:")) { if (driving && item(id.slice(6))?.car) { toast("Step out of your car to retrieve another."); } else apply(); }
    if (id.startsWith("buy:")) sniper.load();
    if (driving && story.current()?.kind === "enterCar") story.advance();
  };
  // A step pinned to a character's home follows that character if they have wandered.
  const live = (at: [number, number]): [number, number] => { const n = people.find(q => q.at[0] === at[0] && q.at[1] === at[1]); return n ? [n.node.position.x, n.node.position.z] : at; };
  let dest: string | [number, number] | null = null;
  const spot = (): [number, number] | null => {
    if (typeof dest === "string") {
      const who = people.find(n => n.name === dest)?.node ?? sniper.targets().find(w => w.name === dest && w.node.isEnabled())?.node;
      if (who) return [who.position.x, who.position.z];
      dest = null;
    } else if (dest) return dest;
    const o = story.current(); if (o) return o.at ? live(o.at) : [car.position.x, car.position.z];
    const g = story.guide(); return g ? live(people.find(n => n.id === g.id)!.at) : story.tip;
  };
  const marks = (): Mark[] => {
    const out: Mark[] = [], o = story.current(), g = story.guide(), m = story.active();
    for (const n of people) if (n.node.isEnabled() && (n.id === g?.id || n.id === m?.giver || story.level(n.id) > 0))
      out.push({ x: n.node.position.x, z: n.node.position.z, name: n.name, info: `${n.job}${n.id === g?.id ? " · your next contact" : ""}`, kind: "live" });
    if (m?.id === "quiet-deal") for (const w of sniper.targets()) if (w.role === "target") out.push({ x: w.node.position.x, z: w.node.position.z, name: w.name, info: "Marked target (live position)", kind: "target" });
    if (o) { const at = o.at ? live(o.at) : [car.position.x, car.position.z]; out.push({ x: at[0], z: at[1], name: o.kind === "snipe" || o.prompt === "take the sniper position" ? "Vantage point" : "Objective", info: o.text, kind: "goal" }); }
    for (const s of SHOPS) out.push({ x: s[2], z: s[3], name: s[1], info: "Shop", kind: "shop" });
    return out;
  };
  const me = () => { const p = driving ? car : player; return { x: p.position.x, z: p.position.z, angle: p.rotation.y }; };
  const map = createMap(root, solids, () => ({ marks: marks(), me: me() }), m => { dest = m.kind === "live" || m.kind === "target" ? m.name : [m.x, m.z]; showMap(false); toast(`Destination set: ${m.name}`); }, () => showMap(false));
  const showMap = (v: boolean) => { if (v && (briefing || sniper.scoped)) return; clear(); map.toggle(v); if (v && document.pointerLockElement) document.exitPointerLock(); };
  const dist = (x: number, z: number) => { const p = driving ? car.position : player.position; return Math.hypot(p.x - x, p.z - z); };
  const nearby = () => (driving ? undefined : people.find(n => n.node.isEnabled() && dist(n.node.position.x, n.node.position.z) < 2.6));
  /** What E would do right now, if anything. */
  const action = () => {
    const o = story.current();
    if (o?.kind === "interact" && dist(...o.at!) < 4.5 && Math.abs(speed) < 2 && (!o.inCar || driving))
      return { label: o.prompt!, run: () => {
        if (o.prompt === "take a photo") { fade(); toast("Photo taken"); } else if (o.take) toast("Picked up. You are carrying it.");
        story.advance(); audio.thud();
      } };
    const s = atShop();
    if (s && !o?.kind.startsWith("interact")) return { label: `shop at ${s[1]}`, run: () => show(story.shop(s[0])) };
    const n = nearby();
    return n ? { label: `talk to ${n.name}`, run: () => { if (dest === n.name) dest = null; const g = story.guide(); show(g?.id === n.id && g.ready ? story.choose(`offer:${g.mission}`) : story.chat(n.id)); } } : null;
  };

  // The package: waiting at the pickup, then held by the player until delivered.
  const crate = new TransformNode("crate", scene), held = new TransformNode("held", scene);
  for (const [n, s] of [[crate, 1], [held, 0.45]] as const) {
    box(1, 0.7, 1, 0, 0, 0, "#b9793f", n); box(1.03, 0.73, 0.18, 0, 0, 0, "#ffe14d", n); box(0.18, 0.73, 1.03, 0, 0, 0, "#ffe14d", n); n.scaling.setAll(s);
  }
  held.parent = player; held.position.set(0, 1.15, 0.42);
  const ring = CreateTorus("zone", { diameter: 5, thickness: 0.18, tessellation: 32 }, scene);
  const gold = new StandardMaterial("gold", scene); gold.disableLighting = true; gold.emissiveColor = new Color3(1, 0.85, 0.2); ring.material = gold;
  for (const [x, z] of [...[...MISSIONS.flatMap(q => q.steps.flatMap(o => o.at && !NPCS.some(n => n.at[0] === o.at![0] && n.at[1] === o.at![1]) ? [o.at] : [])), ...NPCS.map(n => n.at)], [car.position.x, car.position.z]])
    if (solids.some(b => Math.abs(x - b.x) < b.w / 2 + 0.4 && Math.abs(z - b.z) < b.d / 2 + 0.4)) console.error(`Blocked mission location ${x},${z}`);
  // Push the car out of whatever it overlaps instead of rejecting the move, so it can never wedge.
  const resolve = () => {
    const c = car.position, s = Math.sin(car.rotation.y), k = Math.cos(car.rotation.y), r = 1.1, edge = LIMIT - r;
    let total = 0;
    for (let pass = 0; pass < 3; pass++) for (const o of [-1.2, 0, 1.2]) {
      for (const b of solids) {
        const x = c.x + s * o, z = c.z + k * o;
        const dx = x - Math.max(b.x - b.w / 2, Math.min(x, b.x + b.w / 2)), dz = z - Math.max(b.z - b.d / 2, Math.min(z, b.z + b.d / 2));
        const d = Math.hypot(dx, dz);
        if (d >= r) continue;
        if (d > 1e-4) { c.x += dx / d * (r - d); c.z += dz / d * (r - d); total += r - d; }
        else {
          const ex = b.w / 2 + r - Math.abs(x - b.x), ez = b.d / 2 + r - Math.abs(z - b.z);
          if (ex < ez) c.x += Math.sign(x - b.x || 1) * ex; else c.z += Math.sign(z - b.z || 1) * ez;
          total += Math.min(ex, ez);
        }
      }
      const x = c.x + s * o, z = c.z + k * o;
      const px = Math.max(-edge, Math.min(edge, x)) - x, pz = Math.max(-edge, Math.min(edge, z)) - z;
      c.x += px; c.z += pz; total += Math.hypot(px, pz);
    }
    return total;
  };
  let orbit = 0, lookIdle = 9, reach = 7;
  const walls = solids.filter(b => b.w > 2);

  display.setEnabled(false);
  apply();
  const stick = root.querySelector<HTMLElement>(".stick")!, knob = stick.firstElementChild as HTMLElement;
  const abort = new AbortController(), o = { signal: abort.signal };
  const press = (code: string) => { if (paused) return; audio.start(); audio.mute(false); if (briefing || gunKey(code)) return; if (code === "KeyE") use(); else keys.add(code); };
  addEventListener("keydown", e => {
    if (e.code === "Escape") { if (!e.repeat) { if (briefing) show(null); else if (map.open) showMap(false); else if (sniper.scoped) sniper.close(); else setPaused(!paused); } return; }
    if (e.code === "KeyJ" && !e.repeat && !paused) { show(briefing ? null : story.journal()); return; }
    if (e.code === "Space") e.preventDefault();
    if (!e.repeat) press(e.code);
  }, o);
  addEventListener("keyup", e => keys.delete(e.code), o);
  addEventListener("blur", () => setPaused(true), o);
  document.addEventListener("visibilitychange", () => { if (document.hidden) setPaused(true); }, o);
  document.addEventListener("pointerlockchange", () => { if (!document.pointerLockElement && !paused && !briefing && !map.open) { if (sniper.scoped) sniper.close(); else setPaused(true); } }, o);
  const look = (dx: number, dy: number) => { if (sniper.scoped) { sniper.aim(dx, dy); return; } lookIdle = 0; if (driving) orbit = Math.max(-2.6, Math.min(2.6, orbit + dx * 0.004)); else yaw += dx * 0.005; pitch = Math.min(1.1, Math.max(0.1, pitch + dy * 0.004)); };
  const moveStick = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect(), h = r.width / 2;
    let x = (e.clientX - r.left - h) / h, y = (e.clientY - r.top - h) / h;
    const n = Math.max(1, Math.hypot(x, y)); jx = x / n; jy = y / n;
    knob.style.transform = `translate(${jx * h * 0.6}px, ${jy * h * 0.6}px)`;
  };
  root.addEventListener("pointerdown", e => {
    audio.start();
    const t = e.target as HTMLElement, key = t.dataset.key;
    if (key) { t.setPointerCapture(e.pointerId); press(key); }
    else if (stick.contains(t)) { stickId = e.pointerId; stick.setPointerCapture(stickId); moveStick(e); }
    else if (t === canvas) {
      if (e.pointerType === "mouse") { if (!paused) canvas.requestPointerLock?.(); }
      else { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; }
    }
  }, o);
  root.addEventListener("pointermove", e => {
    if (e.pointerId === stickId) moveStick(e);
    else if (e.pointerId === lookId) { look(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; }
    else if (document.pointerLockElement === canvas) look(e.movementX, e.movementY);
  }, o);
  canvas.addEventListener("mousedown", e => { if (paused || briefing || map.open) return; if (e.button === 2) sniper.toggle(); else if (e.button === 0) sniper.fire(); }, o);
  root.addEventListener("contextmenu", e => e.preventDefault(), o);
  addEventListener("wheel", e => { if (sniper.scoped) sniper.zoom(e.deltaY < 0 ? 1 : -1); }, o);
  const up = (e: PointerEvent) => {
    const key = (e.target as HTMLElement).dataset.key; if (key) keys.delete(key);
    if (e.pointerId === stickId) { stickId = -1; jx = jy = 0; knob.style.transform = ""; }
    if (e.pointerId === lookId) lookId = -1;
  };
  root.addEventListener("pointerup", up, o); root.addEventListener("pointercancel", up, o);
  addEventListener("resize", () => engine.resize(), o);

  const setQuality = (q: Quality) => {
    const ratio = Math.min(devicePixelRatio, q === "high" ? 2 : q === "medium" ? 1.25 : 0.75);
    engine.setHardwareScalingLevel(1 / ratio);
    scene.fogEnd = q === "low" ? 110 : 160; camera.maxZ = 200; world.setQuality(q); life.setQuality(q);
  };
  const has = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
  setQuality(quality);
  const coarse = matchMedia("(pointer: coarse)"), inst = new SceneInstrumentation(scene);
  const target = new Vector3();
  let frames = 0, time = 0, worst = 0;

  engine.runRenderLoop(() => {
    const raw = engine.getDeltaTime(), dt = Math.min(raw / 1000, 0.05);
    if (!paused && !briefing && !map.open && !sniper.scoped && !(coarse.matches && innerHeight > innerWidth)) {
      const fwd = has("KeyW", "ArrowUp") - has("KeyS", "ArrowDown") - jy;
      const side = has("KeyD", "ArrowRight") - has("KeyA", "ArrowLeft") + jx;
      if (driving) {
        speed += Math.max(-1, Math.min(1, fwd)) * (fwd * speed < 0 ? spec.brake : spec.accel) * dt;
        const braking = keys.has("Space") || fwd * speed < 0;
        tail.emissiveColor.set(braking ? 1 : 0.3, 0.02, 0.05);
        steer += (Math.max(-1, Math.min(1, side)) - steer) * Math.min(1, dt * 8);
        speed *= Math.exp(-(keys.has("Space") ? 3 : 0.6) * dt);
        speed = Math.max(-7, Math.min(spec.top, speed));
        const turn = steer * Math.max(-1, Math.min(1, speed / 6)) * (2.1 - Math.abs(speed) / 40) * spec.grip * dt;
        const a = car.rotation.y + turn;
        const x = car.position.x + Math.sin(a) * speed * dt, z = car.position.z + Math.cos(a) * speed * dt;
        if (life.blocks(x, z, car.position, 1.2)) speed *= -0.25;
        else {
          car.position.x = x; car.position.z = z; car.rotation.y = a;
          const push = resolve();
          if (push > 0.03) {
            if (Math.abs(speed) > 6 && cooldown <= 0) { audio.thud(); fade(); cooldown = 0.6; }
            speed *= Math.exp(-push * 3);
          }
        }
      } else {
        const len = Math.max(1, Math.hypot(fwd, side)), v = (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 9 : 4.5) * dt / len;
        const mx = (Math.sin(yaw) * fwd + Math.cos(yaw) * side) * v, mz = (Math.cos(yaw) * fwd - Math.sin(yaw) * side) * v;
        const p = player.position;
        if (!life.blocks(p.x + mx, p.z + mz, p, 0.4) && !hit(p.x + mx, p.z, 0.45) && !nearCar(p.x + mx, p.z, 0.4)) p.x += mx;
        if (!life.blocks(p.x, p.z + mz, p, 0.4) && !hit(p.x, p.z + mz, 0.45) && !nearCar(p.x, p.z + mz, 0.4)) p.z += mz;
        const moving = dt > 0 ? Math.hypot(mx, mz) / dt : 0;
        animate?.(p.y > 0 ? "Jump" : moving > 6 ? "Sprint" : moving > 0.5 ? "Walk" : "Idle", dt);
        if (mx || mz) player.rotation.y = Math.atan2(mx, mz);
        if (keys.has("Space") && p.y === 0) vy = 6;
        vy -= 18 * dt; p.y = Math.max(0, p.y + vy * dt); if (p.y === 0) vy = 0;
      }
    }
    if (!paused) {
      clock += dt; cooldown -= dt; world.update(clock);
      life.update(dt, driving ? [car.position] : [car.position, player.position]);
      if (!briefing) story.tick(dt);
      const riding = story.passenger();
      for (const n of people) {
        n.node.setEnabled(n.name !== riding);
        // Theo strolls his stretch of promenade and stops when you come close.
        const stroll = n.id === "theo" && dist(n.node.position.x, n.node.position.z) > 6;
        if (stroll) { const z = 26 + Math.sin(clock * 0.2) * 4; n.node.rotation.y = z > n.node.position.z ? 0 : Math.PI; n.node.position.z = z; }
        n.anim?.(stroll ? "Walk" : "Idle", dt);
        if (dist(n.at[0], n.at[1]) < 6) n.node.rotation.y = Math.atan2((driving ? car : player).position.x - n.at[0], (driving ? car : player).position.z - n.at[1]);
      }
      // One $2 charge per new contact; contact must break before the same one counts again.
      for (const other of [...life.peds, ...life.traffic, ...people.map(n => n.node)]) {
        const gap = Math.hypot(other.position.x - car.position.x, other.position.z - car.position.z), reach = life.traffic.includes(other) ? 3.4 : 2;
        if (driving && other.isEnabled() && gap < reach && Math.abs(speed) > 1 && !touching.has(other)) { touching.add(other); story.penalty(); audio.thud(); }
        else if (gap > reach + 1.5) touching.delete(other);
      }
      const step = story.current();
      if (step?.kind === "arrive" && driving && dist(...step.at!) < 5) { story.advance(); audio.beep(); }
      if (story.tip && dist(...story.tip) < 5) { story.clearTip(); toast("You found the spot."); }
      if ((toastTime -= dt) <= 0) text(ui.toast, "");
      spin += speed * dt / 0.5;
      for (const w of wheels) w.node.rotation.set(spin, w.front ? -steer * 0.45 : 0, 0);
      if (!driving) tail.emissiveColor.set(0.3, 0.02, 0.05);
    }
    audio.drive(driving, speed);
    const near = !driving && Math.hypot(player.position.x - car.position.x, player.position.z - car.position.z) <= 4;
    const act = action(), to = spot(), q = story.active(), o = story.current();
    text(ui.title, q?.title ?? (story.guide() ? "Next" : "Free roam"));
    if (dest && to && dist(...to) < 4) dest = null;
    text(ui.goal, q ? `${story.step + 1}/${q.steps.length} · ${o!.text}${q.limit ? ` · ${Math.ceil(story.timeLeft)}s` : ""}${story.holding() ? " · 📦" : ""}${story.passenger() ? ` · 🧍 ${story.passenger()} aboard` : ""}` : story.guide()?.text ?? "Talk to people · J for journal");
    text(ui.cash, `$${story.cash}`);
    marker.setEnabled(!!to && dist(...to) > 8); ui.way.hidden = !to;
    const at2 = o?.at ? live(o.at) : undefined;
    ring.setEnabled(!!at2); if (at2) ring.position.set(at2[0], 0.15, at2[1]);
    crate.setEnabled(!!o?.take); held.setEnabled(story.holding());
    if (o?.take) { crate.position.set(o.at![0], 0.6 + Math.sin(clock * 2) * 0.12, o.at![1]); crate.rotation.y = clock * 0.8; }
    if (to) {
      marker.position.set(to[0], 3.5, to[1]);
      const p = driving ? car.position : player.position, d = dist(...to), id = to.join();
      ui.arrow.style.transform = `rotate(${Math.atan2(to[0] - p.x, to[1] - p.z) - yaw}rad)`; const who = typeof dest === "string" ? dest : !o && !dest ? people.find(n => n.id === story.guide()?.id)?.name : undefined;
      text(ui.dist, `${who ? `${who} · ` : ""}${Math.round(d)} m`);
      ui.way.classList.toggle("close", d < 14);
      if (d < 14 && pulsed !== id) { pulsed = id; audio.beep(); }
    }
    const msg = paused || briefing ? "" : act ? `${coarse.matches ? "Tap Use" : "Press E"} to ${act.label}` : near ? (coarse.matches ? "Tap Use to drive" : "Press E to drive") : driving ? `${Math.round(Math.abs(speed) * 3.6)} km/h` : "";
    if (prompt.textContent !== msg) prompt.textContent = msg;
    lookIdle += dt;
    if (driving) {
      if (lookIdle > 1.2) orbit *= Math.exp(-dt * 3);
      yaw = car.rotation.y + orbit;
    }
    const at = driving ? car.position : player.position, max = driving ? 7.5 + Math.abs(speed) / 8 : 5;
    const sy = Math.sin(yaw), cy = Math.cos(yaw), flat = Math.cos(pitch);
    let free = 1.2;
    for (; free < max; free += 0.25) {
      const x = at.x - sy * free * flat, z = at.z - cy * free * flat;
      if (walls.some(b => Math.abs(x - b.x) < b.w / 2 + 1 && Math.abs(z - b.z) < b.d / 2 + 1)) break;
    }
    reach = free < reach ? free : reach + (free - reach) * Math.min(1, dt * 4);
    const ahead = driving ? 5 : 2, lift = (driving ? 1.6 : 1.8) + Math.max(0, max - reach) * 0.35;
    Vector3.LerpToRef(camera.position, target.set(at.x - sy * reach * flat, at.y + lift + Math.sin(pitch) * reach, at.z - cy * reach * flat), 1 - Math.exp(-dt * 12), camera.position);
    camera.setTarget(target.set(at.x + sy * ahead, at.y + (driving ? 0.4 : 1.6), at.z + cy * ahead));
    const sn = story.current();
    sniper.update(paused ? 0 : dt, camera, sn?.kind === "snipe", sn?.kind === "snipe" && !driving && dist(...sn.at!) < 6, story.active()?.id === "quiet-deal", player.position, id => story.available(id), paused || briefing || map.open,
      sn ? sn.text : "");
    map.refresh(); if (sniper.scoped) map.mini(sniper.mini);
    player.setEnabled(!driving && !sniper.scoped);
    scene.render();
    frames++; time += raw; worst = Math.max(worst, raw);
    if (time > 500) {
      const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      stats.textContent = `FPS ${(frames * 1000 / time).toFixed(0)}\nframe ${(time / frames).toFixed(1)} ms\nworst ${worst.toFixed(1)} ms\ndraws ${inst.drawCallsCounter.current}\nheap ${heap ? (heap.usedJSHeapSize / 1048576).toFixed(0) + " MB" : "n/a"}`;
      frames = time = worst = 0;
    }
  });
  return { choose, journal: () => show(story.journal()), reset() { story.reset(); show(null); toast("Progress reset"); }, setPaused, setQuality, dispose() { abort.abort(); audio.dispose(); if (document.pointerLockElement) document.exitPointerLock(); inst.dispose(); scene.dispose(); engine.dispose(); } };
}
