// Pure mission logic: no rendering imports.
export type Objective = { text: string; kind: "talk" | "enterCar" | "interact"; at?: [number, number]; inCar?: boolean; prompt?: string };
export type Mission = { id: string; title: string; brief: string; reward: number; requires: string[]; objectives: Objective[] };
export type Status = "locked" | "available" | "active" | "completed" | "failed";
export const MISSIONS: Mission[] = [{
  id: "first-delivery", title: "The First Delivery", reward: 500, requires: [],
  brief: "Rico here. A package is waiting on the far corner of the block. Collect it and run it down to the promenade. Take your car.",
  objectives: [
    { text: "Get into your car", kind: "enterCar" },
    { text: "Collect the package", kind: "interact", at: [-21.5, 21.5], prompt: "collect the package" },
    { text: "Deliver to the promenade", kind: "interact", at: [41, 0], inCar: true, prompt: "deliver the package" },
  ],
}];
type Save = { v: 1; cash: number; done: string[]; failed: string[]; active: { id: string; step: number } | null };
const KEY = "hela-save", fresh = (): Save => ({ v: 1, cash: 0, done: [], failed: [], active: null });

function load(): Save {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "");
    const ids = (a: unknown) => Array.isArray(a) && a.every(x => typeof x === "string");
    if (s?.v !== 1 || !Number.isFinite(s.cash) || s.cash < 0 || !ids(s.done) || !ids(s.failed)) return fresh();
    const m = MISSIONS.find(x => x.id === s.active?.id), step = s.active?.step;
    s.active = m && Number.isInteger(step) && step >= 0 && step < m.objectives.length ? { id: m.id, step } : null;
    return s;
  } catch { return fresh(); }
}

export function createMissions(onComplete: (m: Mission) => void) {
  let save = load();
  const write = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* storage blocked: progress lasts this visit */ } };
  const active = () => MISSIONS.find(m => m.id === save.active?.id);
  const status = (m: Mission): Status => save.active?.id === m.id ? "active" : save.done.includes(m.id) ? "completed"
    : save.failed.includes(m.id) ? "failed" : m.requires.every(r => save.done.includes(r)) ? "available" : "locked";
  return {
    status, active,
    get cash() { return save.cash; },
    get step() { return save.active?.step ?? 0; },
    objective: () => active()?.objectives[save.active!.step],
    start(m: Mission) { if (save.active || !["available", "failed"].includes(status(m))) return; save.failed = save.failed.filter(i => i !== m.id); save.active = { id: m.id, step: 0 }; write(); },
    fail() { if (!save.active) return; save.failed.push(save.active.id); save.active = null; write(); },
    advance() {
      const m = active(); if (!m) return;
      if (++save.active!.step >= m.objectives.length) { save.active = null; save.done.push(m.id); save.cash += m.reward; write(); onComplete(m); } else write();
    },
    reset() { save = fresh(); write(); },
  };
}
