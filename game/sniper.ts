// Sniper activity and nameplates. Only does anything visible when its mission step is active.
import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder";
import { CreateLathe } from "@babylonjs/core/Meshes/Builders/latheBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { Camera } from "@babylonjs/core/Cameras/camera";
import { Ray } from "@babylonjs/core/Culling/ray";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector";
import { Color3 } from "@babylonjs/core/Maths/math.color";
import { loadCharacter, type Look } from "./models";

export const VANTAGE: [number, number] = [43, -40];
type Who = { id: string; name: string; node: TransformNode; role: "friend" | "civilian" | "hostile" | "target" };
type Result = { id: string; role: Who["role"]; head: boolean } | null;

export function createSniper(scene: Scene, root: HTMLElement, people: Who[], on: { result(r: Result): void; empty(): void; sound(k: "shot" | "click" | "hit" | "head"): void; gear(): { mag: number; reload: number; cooldown: number; sway: number; length: number; color: string; zooms: number[]; ammo: number }; spend(): void }) {
  const paint = (hex: string) => { const m = new StandardMaterial(hex, scene); m.diffuseColor = Color3.FromHexString(hex); return m; };
  const metal = paint("#232634"), wood = paint("#8a4f32"), deck = paint("#fff0dc");
  const zone = (who: Who, head: boolean) => {
    const z = head ? CreateSphere("head", { diameter: 0.36 }, scene) : CreateCylinder("body", { diameter: 0.6, height: 1.4 }, scene);
    z.parent = who.node; z.position.y = head ? 1.6 : 0.72; z.visibility = 0; z.isPickable = false; z.metadata = { who, head };
  };
  // The gang and one bystander, on the open ground the lookout faces.
  const extras: [string, string, Who["role"], number, number, Look][] = [
    ["cass", "Cass Vantor", "target", 2, -40, { hair: "hair", shirt: [0.6, 0.02, 0.02], legs: [0.02, 0.02, 0.02] }],
    ["goon1", "Vantor crew", "hostile", 5, -43, { hair: "buzz", shirt: [0.05, 0.05, 0.05] }],
    ["goon2", "Vantor crew", "hostile", -1, -37, { hair: "buzz", shirt: [0.12, 0.02, 0.02] }],
    ["ollie", "Ollie (bystander)", "civilian", 8, -36, { female: true, hair: "long", shirt: [0.1, 0.5, 0.8] }],
  ];
  const gang = extras.map(([id, name, role, x, z, look]) => {
    const node = new TransformNode(id, scene); node.position.set(x, 0, z); node.rotation.y = Math.PI / 2;
    const who: Who = { id, name, role, node }; const p = { who, anim: null as Awaited<ReturnType<typeof loadCharacter>> | null };
    loadCharacter(scene, node, look).then(a => { p.anim = a; }, console.error);
    people.push(who); node.setEnabled(false); return p;
  });
  people.forEach(w => { zone(w, false); zone(w, true); });

  // Lookout tower and a turned-profile rifle.
  const [tx, tz] = VANTAGE;
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const l = CreateCylinder("leg", { diameter: 0.2, height: 3 }, scene); l.position.set(tx + 2.5 + x, 1.5, tz + z); l.material = wood; }
  const top = CreateCylinder("deck", { diameter: 3.4, height: 0.25, tessellation: 8 }, scene); top.position.set(tx + 2.5, 3.1, tz); top.material = deck;
  const rifle = new TransformNode("rifle", scene);
  const turn = (profile: number[][], y: number, z: number, mat: StandardMaterial) => {
    const m: Mesh = CreateLathe("r", { shape: profile.map(([r, h]) => new Vector3(r, h, 0)), tessellation: 10, cap: Mesh.CAP_ALL }, scene);
    m.rotation.x = Math.PI / 2; m.position.set(0, y, z); m.material = mat; m.parent = rifle; m.isPickable = false;
  };
  turn([[0.035, 0], [0.035, 0.55], [0.02, 0.6], [0.02, 1.05], [0.04, 1.07], [0.04, 1.25]], 0, 0, metal);
  turn([[0.055, 0], [0.04, 0.08], [0.028, 0.12], [0.028, 0.36], [0.05, 0.42], [0.05, 0.48]], 0.11, 0.02, metal);
  turn([[0.085, 0], [0.075, 0.12], [0.035, 0.34], [0.045, 0.5]], -0.03, -0.48, wood);
  rifle.setEnabled(false);

  const make = (cls: string, html = "", parent: HTMLElement = root) => { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; parent.appendChild(d); return d; };
  const ticks = [-4, -3, -2, -1, 1, 2, 3, 4].map(i => `<path d="M${i * 6} -1.6V1.6M-1.6 ${i * 6}H1.6"/>`).join("");
  const overlay = make("scope", `<svg viewBox="-60 -60 120 120" preserveAspectRatio="xMidYMid meet">
    <defs><radialGradient id="g"><stop offset=".72" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>
    <linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#cff" stop-opacity=".16"/><stop offset=".45" stop-color="#cff" stop-opacity="0"/></linearGradient></defs>
    <path fill="#050807" fill-rule="evenodd" d="M-500-500H500V500H-500ZM0-46a46 46 0 1 0 .01 0Z"/>
    <circle r="46" fill="url(#g)"/><circle r="46" fill="url(#s)"/><circle r="48.5" fill="none" stroke="#11160f" stroke-width="5"/><circle r="46" fill="none" stroke="#3a4634" stroke-width=".5"/>
    <g stroke="#050505" stroke-width="1.5"><path d="M-46 0H-27M27 0H46M0 27V46"/></g>
    <g stroke="#050505" stroke-width=".3" fill="none"><path d="M-27 0H-1.5M1.5 0H27M0 -46V-1.5M0 1.5V27"/>${ticks}</g><circle r=".35" fill="#ff3b30"/></svg>`);
  const objective = make("tac obj"), ident = make("tac ident"), rangeBox = make("tac range"), hud = make("ammo"), pad = make("guns"), mini = document.createElement("canvas");
  mini.className = "mini"; root.appendChild(mini);
  for (const [code, label] of [["Aim", "Aim"], ["ZoomOut", "−"], ["ZoomIn", "+"], ["KeyR", "Reload"], ["Fire", "Fire"]] as const) {
    const b = document.createElement("button"); b.dataset.key = code; b.textContent = label; pad.appendChild(b);
  }
  const labels = people.map(() => make("plate"));

  let previewing = false;
  let armed = false, scoped = false, yaw = -Math.PI / 2, pitch = 0.06, zoom = 2, lens = 2, mag = 4, spare = 8, flight = 1, fall = 0, pending: (() => void) | null = null, down: TransformNode | null = null, reload = 0, wait = 0, t = 0, range = "";
  const close = () => { scoped = false; };
  const load = () => { const g = on.gear(); mag = Math.min(g.mag, g.ammo); spare = g.ammo - mag; if (!g.zooms.includes(zoom)) zoom = lens = g.zooms[0];
    rifle.scaling.z = g.length / 1.25; metal.diffuseColor = Color3.FromHexString(g.color); };
  const rearm = () => { load(); reload = wait = 0; down = pending = null; fall = 0; gang.forEach(p => { p.who.node.rotation.x = 0; }); };
  const glow = paint("#000000"); glow.emissiveColor = new Color3(1, 0.85, 0.4);
  const tracer = CreateCylinder("tracer", { diameter: 0.07, height: 1.6, tessellation: 6 }, scene); tracer.material = glow;
  const puff = CreateSphere("puff", { diameter: 0.5, segments: 6 }, scene); puff.material = glow;
  tracer.isPickable = puff.isPickable = false; tracer.setEnabled(false); puff.setEnabled(false);
  const from3 = new Vector3(), to3 = new Vector3();
  const aimDir = () => {
    const sway = on.gear().sway, y = yaw + Math.sin(t * 1.3) * 0.0015 * sway, p = pitch + Math.sin(t * 2.1) * 0.0012 * sway;
    return new Vector3(Math.sin(y) * Math.cos(p), -Math.sin(p), Math.cos(y) * Math.cos(p));
  };
  const eye = new Vector3(tx + 1, 5, tz);
  const cast = () => scene.pickWithRay(new Ray(eye, aimDir(), 200), m => m.isEnabled() && (!!m.metadata?.wall || !!m.metadata?.who));
  const startReload = () => { if (reload <= 0 && mag < on.gear().mag && spare > 0) { reload = on.gear().reload; on.sound("click"); } };

  return {
    get scoped() { return scoped; },
    mini,
    targets: () => gang.map(p => p.who),
    enter() { if (!scoped) { scoped = true; on.sound("click"); } },
    close, rearm,
    /** Shows a rifle, enlarged, beside the shopper. */
    preview(g: { length: number; color: string; at: Vector3 } | null) {
      previewing = !!g; rifle.setEnabled(previewing);
      if (g) { rifle.position.set(g.at.x + 0.2, 2.2, g.at.z + 1.2); rifle.rotation.y = Math.PI / 2; rifle.scaling.set(1.8, 1.8, 1.8 * g.length / 1.25); metal.diffuseColor = Color3.FromHexString(g.color); }
      else { rifle.scaling.set(1, 1, on.gear().length / 1.25); metal.diffuseColor = Color3.FromHexString(on.gear().color); }
    },
    aim(dx: number, dy: number) { yaw += dx * 0.004 / zoom; pitch = Math.max(-0.3, Math.min(0.5, pitch + dy * 0.004 / zoom)); },
    lookAt(x: number, y: number, z: number) { yaw = Math.atan2(x - eye.x, z - eye.z); pitch = Math.atan2(eye.y - y, Math.hypot(x - eye.x, z - eye.z)); },
    zoom(step: number) { const z = on.gear().zooms; zoom = z[Math.max(0, Math.min(z.length - 1, z.indexOf(zoom) + step))]; },
    load,
    toggle() { if (armed) { scoped = !scoped; on.sound("click"); } },
    reload: startReload,
    fire() {
      if (!scoped || pending || reload > 0 || wait > 0) return;
      if (mag === 0) { if (spare > 0) startReload(); else on.empty(); return; }
      const pick = cast(), hit = pick?.pickedMesh?.metadata, who = hit?.who as Who | undefined;
      mag--; on.spend(); wait = on.gear().cooldown; on.sound("shot");
      from3.copyFrom(eye).addInPlace(new Vector3(0, -0.35, 0)); to3.copyFrom(pick?.pickedPoint ?? eye.add(aimDir().scale(60))); flight = 0;
      const result = who ? { id: who.id, role: who.role, head: hit.head as boolean } : null, last = mag === 0 && spare === 0;
      // Nothing reacts until the tracer arrives.
      pending = () => {
        if (who) on.sound(hit.head ? "head" : "hit");
        if (who?.role === "target") { down = who.node; fall = 1.6; }
        on.result(result);
        if (last) on.empty();
      };
    },
    update(dt: number, camera: Camera, active: boolean, ready: boolean, mission: boolean, playerPos: Vector3, giver: (id: string) => boolean, hide: boolean, task: string) {
      t += dt; wait -= dt;
      if (reload > 0 && (reload -= dt) <= 0) { const n = Math.min(on.gear().mag - mag, spare); mag += n; spare -= n; }
      if (flight < 1) {
        flight = Math.min(1, flight + dt / 0.3);
        Vector3.LerpToRef(from3, to3, flight, tracer.position); tracer.lookAt(to3); tracer.rotation.x += Math.PI / 2;
        if (flight === 1) { puff.position.copyFrom(to3); puff.scaling.setAll(1); puff.setEnabled(true); pending?.(); pending = null; }
      } else if (puff.isEnabled()) { puff.scaling.scaleInPlace(Math.max(0, 1 - dt * 5)); if (puff.scaling.x < 0.1) puff.setEnabled(false); }
      tracer.setEnabled(flight < 1);
      if (down && fall > 0) { fall -= dt; down.rotation.x = -(Math.min(1, (1.6 - fall) / 0.6) ** 2) * Math.PI / 2; }
      armed = ready; if (!armed) close();
      for (const p of gang) {
        const node = p.who.node, show = mission || (fall > 0); node.setEnabled(show); if (!show) continue;
        // The target paces his patch so he has to be tracked.
        const walking = p.who.role === "target" && node.rotation.x === 0;
        if (walking) { const was = node.position.x; node.position.x = 2 + Math.sin(t * 0.35) * 4; node.rotation.y = node.position.x > was ? Math.PI / 2 : -Math.PI / 2; }
        p.anim?.(walking ? "Walk" : "Idle", dt);
      }
      if (!previewing) { rifle.setEnabled(armed && !scoped); rifle.position.set(playerPos.x - 0.25, playerPos.y + 1.2, playerPos.z); rifle.rotation.y = -Math.PI / 2; }
      root.classList.toggle("armed", armed); root.classList.toggle("scoped", scoped);
      if (scoped) {
        const c = camera as Camera & { position: Vector3; setTarget(v: Vector3): void };
        c.position.copyFrom(eye); c.setTarget(eye.add(aimDir())); lens += (zoom - lens) * Math.min(1, dt * 9); c.fov = 2 * Math.atan(Math.tan(0.4) / lens);
        if (Math.floor(t * 6) !== Math.floor((t - dt) * 6)) { const h = cast(); range = h?.hit ? `${Math.round(h.distance)} m` : "—";
          const who = h?.pickedMesh?.metadata?.who as Who | undefined; ident.textContent = who ? `${who.role === "target" ? "◎ CONFIRMED TARGET" : who.role === "hostile" ? "CREW" : "DO NOT SHOOT"} · ${who.name}` : "No contact"; }
      } else camera.fov = 0.8;
      overlay.hidden = !scoped; hud.hidden = !active || !armed;
      objective.hidden = ident.hidden = rangeBox.hidden = !scoped; mini.hidden = !scoped;
      const put = (el: HTMLElement, v: string) => { if (el.textContent !== v) el.textContent = v; };
      put(hud, reload > 0 ? "Reloading…" : `${"▮".repeat(mag)}${"▯".repeat(Math.max(0, on.gear().mag - mag))}  ${spare}${scoped ? "" : " · Right-click or Aim"}`);
      put(objective, task); put(rangeBox, `${range} · ${zoom}×`);
      (pad.firstChild as HTMLElement).textContent = scoped ? "Exit" : "Aim";

      // Nameplates: nearest few on screen, fading with distance. In the scope only mission characters show.
      const engine = scene.getEngine(), w = engine.getRenderWidth(), h = engine.getRenderHeight();
      const view = (camera as Camera).viewport.toGlobal(w, h), m = scene.getTransformMatrix();
      const from = scoped ? eye : playerPos;
      const near = people.map((who, i) => ({ who, i, d: Vector3.Distance(from, who.node.position) }))
        .filter(x => !hide && x.who.node.isEnabled() && (scoped ? x.who.role === "target" || x.who.role === "hostile" || x.who.role === "civilian" && x.d < 60 : x.d < 28))
        .sort((a, b) => a.d - b.d).slice(0, 6);
      labels.forEach(l => { l.hidden = true; });
      for (const { who, i, d } of near) {
        const s = Vector3.Project(who.node.position.add(new Vector3(0, 2.3, 0)), Matrix.IdentityReadOnly, m, view);
        if (s.z < 0 || s.z > 1 || scoped && Math.hypot(s.x - w / 2, s.y - h / 2) > 0.36 * Math.min(w, h)) continue;
        const l = labels[i], label = `${who.role === "target" ? "◎ TARGET: " : who.role === "friend" && giver(who.id) ? "◆ " : ""}${who.name}`;
        l.hidden = false; if (l.textContent !== label) l.textContent = label;
        l.className = `plate ${who.role}`; l.style.opacity = String(scoped ? 1 : Math.min(1, (28 - d) / 10));
        l.style.transform = `translate(${s.x / w * root.clientWidth}px, ${s.y / h * root.clientHeight}px) translate(-50%, -100%)`;
      }
    },
    meshes: (): AbstractMesh[] => rifle.getChildMeshes(),
  };
}
