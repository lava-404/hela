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

  box(200, 1, 200, 0, -0.5, 0, "#d9b48f");          // sand
  box(30, 0.1, 200, 75, 0, 0, "#2a9d9f");           // sea
  box(60, 0.04, 60, 0, 0.02, 0, "#c9a7b8");         // sidewalk
  for (const s of [-1, 1]) {                        // road loop
    box(52, 0.04, 9, 0, 0.05, s * 21.5, "#3b3347");
    box(9, 0.04, 34, s * 21.5, 0.05, 0, "#3b3347");
  }
  const solids: Box[] = [];
  const hues = ["#f48fb1", "#80cbc4", "#ffd59e", "#b39ddb"];
  const spots = [[-9, -9], [9, -9], [-9, 9], [9, 9], [-36, -15], [-36, 12], [36, -14], [36, 15], [-10, 36], [13, 36]];
  spots.forEach(([x, z], i) => {
    const h = 6 + (i * 7) % 9;
    box(10, h, 10, x, h / 2, z, hues[i % 4]);
    box(10.6, 0.5, 10.6, x, h, z, "#fff3e0");
    box(10.2, 0.3, 10.2, x, 3, z, "#4dd0e1");
    solids.push({ x, z, w: 10, d: 10 });
  });
  const trunk = box(0.5, 6, 0.5, 0, -20, 0, "#8d5a4a"), leaf = box(4, 0.2, 0.9, 0, -20, 0, "#1f7a5c");
  for (let i = 0; i < 12; i++) {
    const x = -27.5 + (i % 6) * 11, z = i < 6 ? -28 : 28;
    trunk.createInstance("t").position.set(x, 3, z);
    for (let k = 0; k < 3; k++) { const l = leaf.createInstance("l"); l.position.set(x, 6, z); l.rotation.y = k * Math.PI / 3; }
    solids.push({ x, z, w: 0.5, d: 0.5 });
  }

  const player = new TransformNode("player", scene); player.position.set(0, 0, -28);
  box(0.8, 0.9, 0.5, 0, 1.15, 0, "#ff5c8a", player); box(0.5, 0.5, 0.5, 0, 1.9, 0, "#c98a6a", player);
  box(0.7, 0.7, 0.4, 0, 0.35, 0, "#263159", player);
  const car = new TransformNode("car", scene); car.position.set(5, 0, -23.5); car.rotation.y = Math.PI / 2;
  box(2.2, 0.7, 4.4, 0, 0.75, 0, "#20c9c3", car); box(1.9, 0.6, 1.8, 0, 1.4, -0.3, "#fff3e0", car);
  for (const x of [-1.1, 1.1]) for (const z of [-1.4, 1.4]) box(0.3, 0.7, 0.7, x, 0.4, z, "#171421", car);
  mats.forEach(m => m.freeze());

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
  const setPaused = (p: boolean) => { paused = p; clear(); if (p && document.pointerLockElement) document.exitPointerLock(); on.paused(p); };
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
    on.driving(driving);
  };

  const stick = root.querySelector<HTMLElement>(".stick")!, knob = stick.firstElementChild as HTMLElement;
  const abort = new AbortController(), o = { signal: abort.signal };
  const press = (code: string) => { if (paused) return; if (code === "KeyE") use(); else keys.add(code); };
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
    scene.fogEnd = q === "low" ? 110 : 160; camera.maxZ = scene.fogEnd;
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
        speed += Math.max(-1, Math.min(1, fwd)) * (fwd * speed < 0 ? 28 : 12) * dt;
        speed *= Math.exp(-(keys.has("Space") ? 3 : 0.6) * dt);
        speed = Math.max(-7, Math.min(22, speed));
        const turn = Math.max(-1, Math.min(1, side)) * Math.max(-1, Math.min(1, speed / 7)) * 1.8 * dt;
        const a = car.rotation.y + turn;
        const x = car.position.x + Math.sin(a) * speed * dt, z = car.position.z + Math.cos(a) * speed * dt;
        if (carHit(x, z, a)) speed *= -0.25;
        else { car.position.x = x; car.position.z = z; car.rotation.y = a; yaw += turn; }
        if (lookId < 0 && !document.pointerLockElement) yaw += Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)) * Math.min(1, dt * 3);
      } else {
        const len = Math.max(1, Math.hypot(fwd, side)), v = (keys.has("ShiftLeft") || keys.has("ShiftRight") ? 9 : 4.5) * dt / len;
        const mx = (Math.sin(yaw) * fwd + Math.cos(yaw) * side) * v, mz = (Math.cos(yaw) * fwd - Math.sin(yaw) * side) * v;
        const p = player.position;
        if (!hit(p.x + mx, p.z, 0.45) && !nearCar(p.x + mx, p.z, 0.4)) p.x += mx;
        if (!hit(p.x, p.z + mz, 0.45) && !nearCar(p.x, p.z + mz, 0.4)) p.z += mz;
        if (mx || mz) player.rotation.y = Math.atan2(mx, mz);
        if (keys.has("Space") && p.y === 0) vy = 6;
        vy -= 18 * dt; p.y = Math.max(0, p.y + vy * dt); if (p.y === 0) vy = 0;
      }
    }
    const at = driving ? car.position : player.position, max = driving ? 11 : 7;
    target.set(at.x, at.y + 1.8, at.z);
    let d = 1;
    for (; d < max; d += 0.25) if (hit(at.x - Math.sin(yaw) * d * Math.cos(pitch), at.z - Math.cos(yaw) * d * Math.cos(pitch), 0.3)) break;
    camera.position.set(at.x - Math.sin(yaw) * d * Math.cos(pitch), target.y + Math.sin(pitch) * d, at.z - Math.cos(yaw) * d * Math.cos(pitch));
    camera.setTarget(target);
    scene.render();
    frames++; time += raw; worst = Math.max(worst, raw);
    if (time > 500) {
      const heap = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
      stats.textContent = `FPS ${(frames * 1000 / time).toFixed(0)}\nframe ${(time / frames).toFixed(1)} ms\nworst ${worst.toFixed(1)} ms\ndraws ${inst.drawCallsCounter.current}\nheap ${heap ? (heap.usedJSHeapSize / 1048576).toFixed(0) + " MB" : "n/a"}`;
      frames = time = worst = 0;
    }
  });
  return { setPaused, setQuality, dispose() { abort.abort(); if (document.pointerLockElement) document.exitPointerLock(); inst.dispose(); scene.dispose(); engine.dispose(); } };
}
