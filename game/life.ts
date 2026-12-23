import { Scene } from "@babylonjs/core/scene";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { loadCar, loadCharacter, type Look } from "./models";

const LOOKS: (Look & { size: [number, number]; pace: number })[] = [
  { female: true, hair: "long", shirt: [0.02, 0.6, 0.6], legs: [0.7, 0.65, 0.55], size: [0.96, 0.96], pace: 1.5 },
  { hair: "buzz", skin: [0.17, 0.07, 0.035], shirt: [0.85, 0.7, 0.08], legs: [0.12, 0.12, 0.14], size: [1.1, 1.02], pace: 1.2 },
  { female: true, hair: "buns", skin: [0.8, 0.5, 0.35], shirt: [0.35, 0.08, 0.6], legs: [0.03, 0.03, 0.05], size: [0.92, 0.91], pace: 1.9 },
  { hair: "hair", skin: [0.35, 0.17, 0.09], shirt: [0.8, 0.8, 0.78], legs: [0.3, 0.16, 0.08], size: [0.93, 1.07], pace: 1.6 },
];

type P = { x: number; z: number };
/** Pedestrians pace fixed lines; traffic laps the inner lane and brakes for whatever is ahead. */
export function createLife(scene: Scene) {
  const node = (name: string) => new TransformNode(name, scene);
  const peds = [[-13, -14.8, 13, -14.8], [13, 14.8, -13, 14.8], [-14.8, 13, -14.8, -13], [14.8, -13, 14.8, 13]].map(([ax, az, bx, bz], i) => {
    const root = node("ped"); root.position.set(ax, 0, az);
    const p = { root, pace: LOOKS[i].pace, a: { x: ax, z: az }, b: { x: bx, z: bz }, wait: i, anim: null as Awaited<ReturnType<typeof loadCharacter>> | null };
    const look = LOOKS[i]; root.scaling.set(look.size[0], look.size[1], look.size[0]);
    loadCharacter(scene, root, look).then(a => { p.anim = a; }, console.error);
    return p;
  });
  const R = 19.8, corners = [[R, -R], [R, R], [-R, R], [-R, -R]];
  const cars = [0, 2, 1].map((c, i) => {
    const root = node("traffic"); root.position.set(corners[c][0], 0, corners[c][1]);
    const car = { root, next: (c + 1) % 4, speed: 0, wheels: [] as Awaited<ReturnType<typeof loadCar>>, spin: 0 };
    loadCar(scene, root, ["taxi", "van", "suv"][i]).then(w => { car.wheels = w; }, console.error);
    return car;
  });
  let limit = { peds: 0, cars: 0 };
  return {
    peds: peds.map(p => p.root),
    traffic: cars.map(c => c.root),
    setQuality(q: "low" | "medium" | "high") {
      limit = q === "low" ? { peds: 0, cars: 0 } : q === "medium" ? { peds: 3, cars: 2 } : { peds: 4, cars: 3 };
      peds.forEach((p, i) => p.root.setEnabled(i < limit.peds)); cars.forEach((c, i) => c.root.setEnabled(i < limit.cars));
    },
    /** True when a move to (x, z) would push further into a traffic car. */
    blocks(x: number, z: number, from: P, r: number) {
      return cars.some((c, i) => i < limit.cars && Math.hypot(x - c.root.position.x, z - c.root.position.z) < r + 1.6
        && Math.hypot(x - c.root.position.x, z - c.root.position.z) < Math.hypot(from.x - c.root.position.x, from.z - c.root.position.z));
    },
    update(dt: number, obstacles: P[]) {
      for (let i = 0; i < limit.peds; i++) {
        const p = peds[i], at = p.root.position;
        if (p.wait > 0) { p.wait -= dt; p.anim?.("Idle", dt); continue; }
        const dx = p.b.x - at.x, dz = p.b.z - at.z, d = Math.hypot(dx, dz);
        if (d < 0.2) { const t = p.a; p.a = p.b; p.b = t; p.wait = 2; continue; }
        at.x += dx / d * p.pace * dt; at.z += dz / d * p.pace * dt; p.root.rotation.y = Math.atan2(dx, dz); p.anim?.("Walk", dt);
      }
      for (let i = 0; i < limit.cars; i++) {
        const c = cars[i], at = c.root.position, [tx, tz] = corners[c.next];
        const dx = tx - at.x, dz = tz - at.z, d = Math.hypot(dx, dz);
        if (d < 0.3) { c.next = (c.next + 1) % 4; continue; }
        const fx = dx / d, fz = dz / d;
        const stop = obstacles.some(o => { const ox = o.x - at.x, oz = o.z - at.z, f = ox * fx + oz * fz; return f > 0 && f < 7 && Math.abs(ox * fz - oz * fx) < 2.3; });
        c.speed += ((stop ? 0 : 6) - c.speed) * Math.min(1, dt * (stop ? 8 : 1.5));
        at.x += fx * c.speed * dt; at.z += fz * c.speed * dt; c.root.rotation.y = Math.atan2(fx, fz); c.spin += c.speed * dt / 0.5;
        for (const w of c.wheels) w.node.rotation.set(c.spin, 0, 0);
      }
    },
  };
}
