import { Engine as B } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { SceneInstrumentation } from "@babylonjs/core/Instrumentation/sceneInstrumentation";
import "@babylonjs/core/Meshes/instancedMesh";
import { createWorld } from "./world";
import { createAudio } from "./audio";

export type Quality = "low" | "medium" | "high";
export type Engine = { setPaused(p: boolean): void; setQuality(q: Quality): void; dispose(): void };
type Box = { x: number; z: number; w: number; d: number };
const LIMIT = 48;

export function createGame(root: HTMLElement, canvas: HTMLCanvasElement, stats: HTMLElement, quality: Quality,
  on: { paused(p: boolean): void; driving(d: boolean): void }): Engine {
  const engine = new B(canvas, quality !== "low");
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.98, 0.55, 0.48, 1);
  scene.fogMode = Scene.FOGMODE_LINEAR; scene.fogColor = new Color3(0.98, 0.55, 0.48);
  scene.fogStart = 60; scene.fogEnd = 160;
  const light = new HemisphericLight("sun", new Vector3(-0.5, 1, 0.3), scene);
  light.diffuse = new Color3(1, 0.85, 0.75); light.groundColor = new Color3(0.35, 0.2, 0.5);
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
  // Jointed character: limbs hang from pivots so they can swing.
  const pivot = (x: number, y: number, z: number, parent: TransformNode) => { const n = new TransformNode("j", scene); n.position.set(x, y, z); n.parent = parent; return n; };
  const body = pivot(0, 0, 0, player);
  box(0.7, 0.85, 0.4, 0, 1.3, 0, "#ff5c8a", body); box(0.3, 0.8, 0.42, 0, 1.3, 0, "#fff3e0", body);
  box(0.45, 0.45, 0.45, 0, 1.98, 0, "#c98a6a", body); box(0.5, 0.16, 0.5, 0, 2.24, -0.02, "#2b1b17", body);
  const legs = [-0.19, 0.19].map(x => { const j = pivot(x, 0.9, 0, body); box(0.27, 0.9, 0.3, 0, -0.45, 0, "#263159", j); return j; });
  const arms = [-0.47, 0.47].map(x => { const j = pivot(x, 1.65, 0, body); box(0.2, 0.75, 0.22, 0, -0.36, 0, "#ff5c8a", j); return j; });
  const car = new TransformNode("car", scene); car.position.set(5, 0, -23.5); car.rotation.y = Math.PI / 2;
  const shell = pivot(0, 0, 0, car);
  box(2.2, 0.5, 4.5, 0, 0.7, 0, "#20c9c3", shell); box(2.1, 0.25, 1.5, 0, 1.05, 1.45, "#20c9c3", shell);
  box(2.24, 0.1, 4.54, 0, 0.72, 0, "#fff3e0", shell); box(1.85, 0.55, 0.12, 0, 1.3, 0.65, "#355c7d", shell).rotation.x = -0.5;
  box(1.9, 0.35, 1.5, 0, 1.1, -0.5, "#4a3b5c", shell); box(2.1, 0.3, 0.8, 0, 1.05, -1.8, "#20c9c3", shell);
  for (const x of [-0.7, 0.7]) box(0.45, 0.18, 0.08, x, 0.8, 2.28, "#fff7c2", shell);
  const tail = new StandardMaterial("tail", scene); tail.diffuseColor = Color3.Black();
  for (const x of [-0.7, 0.7]) box(0.5, 0.18, 0.08, x, 0.8, -2.28, "#000000", shell).material = tail;
  const wheels = [[-1.1, 1.45], [1.1, 1.45], [-1.1, -1.45], [1.1, -1.45]].map(([x, z]) => {
    const steer = pivot(x, 0.42, z, car), spin = pivot(0, 0, 0, steer);
    box(0.32, 0.8, 0.5, 0, 0, 0, "#171421", spin); box(0.32, 0.5, 0.8, 0, 0, 0, "#171421", spin); box(0.36, 0.3, 0.3, 0, 0, 0, "#fff3e0", spin);
    return { steer, spin, front: z > 0 };
  });
  mats.forEach(m => m.freeze());
  const prompt = root.querySelector<HTMLElement>(".prompt")!, flash = root.querySelector<HTMLElement>(".flash")!;
  let steer = 0, stride = 0, clock = 0, cooldown = 0;
  const fade = () => flash.animate([{ opacity: 0.8 }, { opacity: 0 }], { duration: 350 });

  const hit = (x: number, z: number, r: number) => {
    if (Math.abs(x) > LIMIT || Math.abs(z) > LIMIT) return true;
    for (const b of solids) if (Math.abs(x - b.x) < b.w / 2 + r && Math.abs(z - b.z) < b.d / 2 + r) return true;
    return false;
  };
  // The car is approximated by three circles along its length.
  const carHit = (x: number, z: number, yaw: number) => {
    for (let o = -1.2; o <= 1.2; o += 1.2) if (hit(x + Math.sin(yaw) * o, z + Math.cos(yaw) * o, 1.15)) return true;
    return false;
  };
  const nearCar = (x: number, z: number, r: number) => {
    const dx = x - car.position.x, dz = z - car.position.z, s = Math.sin(car.rotation.y), c = Math.cos(car.rotation.y);
    return Math.abs(dx * c - dz * s) < 1.1 + r && Math.abs(dx * s + dz * c) < 2.2 + r;
  };

  const keys = new Set<string>();
  let driving = false, paused = false, speed = 0, vy = 0, yaw = 0, pitch = 0.35, jx = 0, jy = 0, stickId = -1, lookId = -1, lx = 0, ly = 0;
  const clear = () => { keys.clear(); jx = jy = 0; stickId = lookId = -1; knob.style.transform = ""; };
  const setPaused = (p: boolean) => { paused = p; audio.mute(p); clear(); if (p && document.pointerLockElement) document.exitPointerLock(); on.paused(p); };
  const use = () => {
    if (!driving) {
      if (Math.hypot(player.position.x - car.position.x, player.position.z - car.position.z) > 4) return;
      driving = true; player.setEnabled(false); yaw = car.rotation.y;
    } else {
      if (Math.abs(speed) > 2) return;
      const a = car.rotation.y;
      for (const [f, s] of [[0, -2.2], [0, 2.2], [-3.4, 0], [3.4, 0]]) {
        const x = car.position.x + Math.sin(a) * f + Math.cos(a) * s, z = car.position.z + Math.cos(a) * f - Math.sin(a) * s;
        if (hit(x, z, 0.45)) continue;
        player.position.set(x, 0, z); player.setEnabled(true); driving = false; speed = 0; break;
      }
    }
    fade(); on.driving(driving);
  };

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
  const look = (dx: number, dy: number) => { yaw += dx * 0.005; pitch = Math.min(1.1, Math.max(0.1, pitch + dy * 0.004)); };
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
    scene.fogEnd = q === "low" ? 110 : 160; camera.maxZ = 200; world.setDetail(q !== "low");
  };
  setQuality(quality);
  const has = (a: string, b: string) => (keys.has(a) || keys.has(b) ? 1 : 0);
  const coarse = matchMedia("(pointer: coarse)"), inst = new SceneInstrumentation(scene);
  const target = new Vector3();
  let frames = 0, time = 0, worst = 0;

  engine.runRenderLoop(() => {
    const raw = engine.getDeltaTime(), dt = Math.min(raw / 1000, 0.05);
    if (!paused && !(coarse.matches && innerHeight > innerWidth)) {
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
        if (carHit(x, z, a)) {
          if (Math.abs(speed) > 4 && cooldown <= 0) { audio.thud(); fade(); cooldown = 0.6; }
          speed *= -0.25;
        }
        else { car.position.x = x; car.position.z = z; car.rotation.y = a; yaw += turn; }
        if (lookId < 0 && !document.pointerLockElement) yaw += Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)) * Math.min(1, dt * 3);
      } else {
        const len = Math.max(1, Math.hypot(fwd, side)), v = (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 9 : 4.5) * dt / len;
        const mx = (Math.sin(yaw) * fwd + Math.cos(yaw) * side) * v, mz = (Math.cos(yaw) * fwd - Math.sin(yaw) * side) * v;
        const p = player.position;
        if (!hit(p.x + mx, p.z, 0.45) && !nearCar(p.x + mx, p.z, 0.4)) p.x += mx;
        if (!hit(p.x, p.z + mz, 0.45) && !nearCar(p.x, p.z + mz, 0.4)) p.z += mz;
        const moving = dt > 0 ? Math.hypot(mx, mz) / dt : 0;
        stride += moving * dt * 2;
        const swing = p.y > 0 ? 0 : Math.sin(stride) * Math.min(1, moving / 8);
        legs.forEach((l, i) => l.rotation.x = p.y > 0 ? -0.6 + i : swing * (i ? -1 : 1));
        arms.forEach((a, i) => a.rotation.x = p.y > 0 ? -2.3 : swing * (i ? 1 : -1) + Math.sin(clock * 2) * 0.04);
        body.position.y = Math.abs(swing) * 0.08; body.rotation.x = moving > 6 ? 0.18 : 0;
        if (mx || mz) player.rotation.y = Math.atan2(mx, mz);
        if (keys.has("Space") && p.y === 0) vy = 6;
        vy -= 18 * dt; p.y = Math.max(0, p.y + vy * dt); if (p.y === 0) vy = 0;
      }
    }
    if (!paused) {
      clock += dt; cooldown -= dt; world.update(clock);
      for (const w of wheels) { w.spin.rotation.x += speed * dt / 0.4; if (w.front) w.steer.rotation.y = steer * 0.45; }
      shell.rotation.z = steer * speed * 0.003;
      if (!driving) tail.emissiveColor.set(0.3, 0.02, 0.05);
    }
    audio.drive(driving, speed);
    const near = !driving && Math.hypot(player.position.x - car.position.x, player.position.z - car.position.z) <= 4;
    const msg = paused ? "" : near ? (coarse.matches ? "Tap Enter to drive" : "Press E to drive") : driving ? `${Math.round(Math.abs(speed) * 3.6)} km/h` : "";
    if (prompt.textContent !== msg) prompt.textContent = msg;
    const at = driving ? car.position : player.position, max = driving ? 9 + Math.abs(speed) / 6 : 7;
    target.set(at.x, at.y + 1.8, at.z);
    let d = 1;
    for (; d < max; d += 0.25) if (hit(at.x - Math.sin(yaw) * d * Math.cos(pitch), at.z - Math.cos(yaw) * d * Math.cos(pitch), 0.3)) break;
    Vector3.LerpToRef(camera.position, target.set(at.x - Math.sin(yaw) * d * Math.cos(pitch), target.y + Math.sin(pitch) * d, at.z - Math.cos(yaw) * d * Math.cos(pitch)), 1 - Math.exp(-dt * 14), camera.position);
    camera.setTarget(target.set(at.x, at.y + 1.8, at.z));
    scene.render();
    frames++; time += raw; worst = Math.max(worst, raw);
    if (time > 500) {
      const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      stats.textContent = `FPS ${(frames * 1000 / time).toFixed(0)}\nframe ${(time / frames).toFixed(1)} ms\nworst ${worst.toFixed(1)} ms\ndraws ${inst.drawCallsCounter.current}\nheap ${heap ? (heap.usedJSHeapSize / 1048576).toFixed(0) + " MB" : "n/a"}`;
      frames = time = worst = 0;
    }
  });
  return { setPaused, setQuality, dispose() { abort.abort(); audio.dispose(); if (document.pointerLockElement) document.exitPointerLock(); inst.dispose(); scene.dispose(); engine.dispose(); } };
}
