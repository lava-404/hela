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
import { createMissions, MISSIONS } from "./missions";
import { createLife } from "./life";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { loadCar, loadCharacter } from "./models";

export type Quality = "low" | "medium" | "high";
export type Engine = { reset(): void; setPaused(p: boolean): void; setQuality(q: Quality): void; dispose(): void };
type Box = { x: number; z: number; w: number; d: number };
const LIMIT = 48;

export function createGame(root: HTMLElement, canvas: HTMLCanvasElement, stats: HTMLElement, quality: Quality,
  on: { paused(p: boolean): void; driving(d: boolean): void }): Engine {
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
  loadCar(scene, car).then(w => { wheels = w; car.getChildMeshes().forEach(m => world.addCaster(m)); }, failed);
  loadCharacter(scene, player).then(a => { animate = a; player.getChildMeshes().forEach(m => world.addCaster(m)); }, failed);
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
    if (briefing) { brief(false); missions.start(mission); if (driving && missions.objective()?.kind === "enterCar") missions.advance(); return; }
    const act = action(); if (act) { act.run(); return; }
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
    if (driving && missions.objective()?.kind === "enterCar") missions.advance();
  };

  const life = createLife(scene), mission = MISSIONS[0];
  const contact = new TransformNode("contact", scene); contact.position.set(-3, 0, -26.5); contact.rotation.y = 1.4;
  let contactAnim: Awaited<ReturnType<typeof loadCharacter>> | null = null;
  loadCharacter(scene, contact, { hair: "buzz", skin: [0.3, 0.14, 0.07], shirt: [0.02, 0.45, 0.4], legs: [0.6, 0.55, 0.45] }).then(a => { contactAnim = a; }, failed);
  const marker = CreateCylinder("marker", { diameter: 1.2, height: 9, cap: 0, tessellation: 20, sideOrientation: 2 }, scene);
  const beam = new StandardMaterial("beam", scene); beam.disableLighting = true; beam.emissiveColor = new Color3(1, 0.85, 0.2); beam.alpha = 0.28; marker.material = beam;
  const $ = (c: string) => root.querySelector<HTMLElement>(c)!;
  const ui = { title: $(".title"), goal: $(".goal"), cash: $(".cash"), arrow: $(".arrow"), dist: $(".dist"), way: $(".way"), toast: $(".toast"), brief: $(".brief") };
  const text = (el: HTMLElement, v: string) => { if (el.textContent !== v) el.textContent = v; };
  let toastTime = 0, briefing = false;
  const toast = (v: string) => { ui.toast.textContent = v; toastTime = 4; };
  const missions = createMissions(m => toast(`Mission complete: ${m.title}  +$${m.reward}`));
  const brief = (open: boolean) => { briefing = ui.brief.classList.toggle("open", open); if (open) { keys.clear(); if (document.pointerLockElement) { document.exitPointerLock(); } } };
  const spot = (): [number, number] | null => {
    const o = missions.objective();
    if (!o) return missions.status(mission) === "available" ? [contact.position.x, contact.position.z] : null;
    return o.at ?? [car.position.x, car.position.z];
  };
  const dist = (x: number, z: number) => { const p = driving ? car.position : player.position; return Math.hypot(p.x - x, p.z - z); };
  /** What E would do for the mission right now, if anything. */
  const action = () => {
    const o = missions.objective();
    if (o?.kind === "interact" && dist(...o.at!) < 4.5 && Math.abs(speed) < 2 && (!o.inCar || driving))
      return { label: o.prompt!, run: () => { const first = o.at![0] < 0; missions.advance(); if (first) toast("Package collected. You are carrying it."); audio.thud(); } };
    if (!driving && !o && dist(contact.position.x, contact.position.z) < 2.8)
      return { label: "talk to Rico", run: () => missions.status(mission) === "completed" ? toast("Rico: Nice work. That delivery is done.") : brief(true) };
    return null;
  };

  // The package: waiting at the pickup, then held by the player until delivered.
  const crate = new TransformNode("crate", scene), held = new TransformNode("held", scene);
  for (const [n, s] of [[crate, 1], [held, 0.45]] as const) {
    box(1, 0.7, 1, 0, 0, 0, "#b9793f", n); box(1.03, 0.73, 0.18, 0, 0, 0, "#ffe14d", n); box(0.18, 0.73, 1.03, 0, 0, 0, "#ffe14d", n); n.scaling.setAll(s);
  }
  held.parent = player; held.position.set(0, 1.15, 0.42);
  const ring = CreateTorus("zone", { diameter: 5, thickness: 0.18, tessellation: 32 }, scene);
  const gold = new StandardMaterial("gold", scene); gold.disableLighting = true; gold.emissiveColor = new Color3(1, 0.85, 0.2); ring.material = gold;
  for (const [x, z] of [...MISSIONS[0].objectives.flatMap(o => o.at ? [o.at] : []), [car.position.x, car.position.z]])
    if (solids.some(b => Math.abs(x - b.x) < b.w / 2 + 2.5 && Math.abs(z - b.z) < b.d / 2 + 2.5)) console.error(`Blocked mission location ${x},${z}`);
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

  const stick = root.querySelector<HTMLElement>(".stick")!, knob = stick.firstElementChild as HTMLElement;
  const abort = new AbortController(), o = { signal: abort.signal };
  const press = (code: string) => { if (paused) return; audio.start(); audio.mute(false); if (code === "KeyE") use(); else keys.add(code); };
  addEventListener("keydown", e => {
    if (e.code === "Escape") { if (!e.repeat) setPaused(!paused); return; }
    if (e.code === "Space") e.preventDefault();
    if (!e.repeat) press(e.code);
  }, o);
  addEventListener("keyup", e => keys.delete(e.code), o);
  addEventListener("blur", () => setPaused(true), o);
  document.addEventListener("visibilitychange", () => { if (document.hidden) setPaused(true); }, o);
  document.addEventListener("pointerlockchange", () => { if (!document.pointerLockElement && !paused) setPaused(true); }, o);
  const look = (dx: number, dy: number) => { lookIdle = 0; if (driving) orbit = Math.max(-2.6, Math.min(2.6, orbit + dx * 0.004)); else yaw += dx * 0.005; pitch = Math.min(1.1, Math.max(0.1, pitch + dy * 0.004)); };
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
    if (!paused && !briefing && !(coarse.matches && innerHeight > innerWidth)) {
      const fwd = has("KeyW", "ArrowUp") - has("KeyS", "ArrowDown") - jy;
      const side = has("KeyD", "ArrowRight") - has("KeyA", "ArrowLeft") + jx;
      if (driving) {
        speed += Math.max(-1, Math.min(1, fwd)) * (fwd * speed < 0 ? 30 : 15) * dt;
        const braking = keys.has("Space") || fwd * speed < 0;
        tail.emissiveColor.set(braking ? 1 : 0.3, 0.02, 0.05);
        steer += (Math.max(-1, Math.min(1, side)) - steer) * Math.min(1, dt * 8);
        speed *= Math.exp(-(keys.has("Space") ? 3 : 0.6) * dt);
        speed = Math.max(-7, Math.min(22, speed));
        const turn = steer * Math.max(-1, Math.min(1, speed / 6)) * (2.1 - Math.abs(speed) / 40) * dt;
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
      life.update(dt, driving ? [car.position] : [car.position, player.position]); contactAnim?.("Idle", dt);
      if ((toastTime -= dt) <= 0) text(ui.toast, "");
      spin += speed * dt / 0.5;
      for (const w of wheels) w.node.rotation.set(spin, w.front ? -steer * 0.45 : 0, 0);
      if (!driving) tail.emissiveColor.set(0.3, 0.02, 0.05);
    }
    audio.drive(driving, speed);
    const near = !driving && Math.hypot(player.position.x - car.position.x, player.position.z - car.position.z) <= 4;
    const act = action(), to = spot(), m = missions.active();
    text(ui.title, m?.title ?? (missions.status(mission) === "completed" ? "Free roam" : "Meet your contact"));
    text(ui.goal, m ? `${missions.step + 1}/${m.objectives.length} · ${missions.objective()!.text}${missions.step === 2 ? " · 📦 carrying package" : ""}` : missions.status(mission) === "completed" ? `${mission.title}: completed` : "Talk to Rico");
    text(ui.cash, `$${missions.cash}`);
    marker.setEnabled(!!to && dist(...to) > 8); ui.way.hidden = !to;
    const at2 = missions.objective()?.at;
    ring.setEnabled(!!at2); if (at2) ring.position.set(at2[0], 0.15, at2[1]);
    const waiting = !!m && missions.step < 2;
    crate.setEnabled(waiting); held.setEnabled(!!m && missions.step === 2);
    const pick = MISSIONS[0].objectives[1].at!;
    crate.position.set(pick[0], 0.6 + Math.sin(clock * 2) * 0.12, pick[1]); crate.rotation.y = clock * 0.8;
    if (to) {
      marker.position.set(to[0], 3.5, to[1]);
      const p = driving ? car.position : player.position;
      ui.arrow.style.transform = `rotate(${Math.atan2(to[0] - p.x, to[1] - p.z) - yaw}rad)`; text(ui.dist, `${Math.round(dist(...to))} m`);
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
    scene.render();
    frames++; time += raw; worst = Math.max(worst, raw);
    if (time > 500) {
      const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      stats.textContent = `FPS ${(frames * 1000 / time).toFixed(0)}\nframe ${(time / frames).toFixed(1)} ms\nworst ${worst.toFixed(1)} ms\ndraws ${inst.drawCallsCounter.current}\nheap ${heap ? (heap.usedJSHeapSize / 1048576).toFixed(0) + " MB" : "n/a"}`;
      frames = time = worst = 0;
    }
  });
  return { reset() { missions.reset(); brief(false); toast("Progress reset"); }, setPaused, setQuality, dispose() { abort.abort(); audio.dispose(); if (document.pointerLockElement) document.exitPointerLock(); inst.dispose(); scene.dispose(); engine.dispose(); } };
}
