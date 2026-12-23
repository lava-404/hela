// Catalogue, inventory and the only rules that move money. No rendering imports.
export type Item = { id: string; shop: "dealer" | "arms" | "clothes"; name: string; price: number; info: string;
  car?: { model: string; top: number; accel: number; grip: number; brake: number };
  rifle?: { mag: number; reload: number; cooldown: number; sway: number; length: number; color: string };
  zooms?: number[]; wear?: { slot: "shirt" | "legs" | "shoe" | "hat"; color: number[] }; rounds?: number; extraMag?: boolean };
const car = (id: string, name: string, price: number, model: string, top: number, accel: number, grip: number, brake: number): Item =>
  ({ id, shop: "dealer", name, price, info: `Top ${Math.round(top * 3.6)} km/h · accel ${accel} · handling ${grip} · brakes ${brake}`, car: { model, top, accel, grip, brake } });
const rifle = (id: string, name: string, price: number, mag: number, reload: number, cooldown: number, sway: number, length: number, color: string, note: string): Item =>
  ({ id, shop: "arms", name, price, info: `${note}. Magazine ${mag} · reload ${reload}s · sway ${sway}×`, rifle: { mag, reload, cooldown, sway, length, color } });
const optic = (id: string, name: string, price: number, zooms: number[]): Item => ({ id, shop: "arms", name, price, zooms, info: `Zoom ${zooms.join(", ")}×` });
const wear = (id: string, name: string, price: number, slot: "shirt" | "legs" | "shoe" | "hat", color: number[]): Item => ({ id, shop: "clothes", name, price, info: `Cosmetic ${slot === "legs" ? "trousers" : slot}`, wear: { slot, color } });

export const ITEMS: Item[] = [
  car("coupe", "Street Coupe", 0, "car", 22, 15, 1, 30), car("sedan", "1984 Sedan", 900, "sedan", 20, 13, 1.15, 34),
  car("suv", "Bayfront SUV", 1500, "suv", 19, 12, 0.9, 40), car("lux", "Luxury SUV", 2600, "suv-luxury", 24, 16, 1, 38), car("racer", "Sunset Racer", 3500, "race", 30, 22, 1.3, 42),
  rifle("bolt", "Harbor Bolt", 0, 4, 1.8, 1.1, 1, 1.25, "#232634", "Balanced"),
  rifle("marlin", "Marlin Semi-auto", 1200, 8, 2.6, 0.55, 1.8, 1.05, "#5a6b3a", "Fast follow-ups, less steady"),
  rifle("longwave", "Longwave", 2200, 3, 2.4, 1.6, 0.35, 1.6, "#8b8f99", "Very steady, slow"),
  optic("std", "Standard optic", 0, [2, 4]), optic("improved", "Improved optic", 500, [2, 4, 6]), optic("high", "High-magnification optic", 900, [4, 6, 8]), optic("advanced", "Advanced optic", 1800, [2, 4, 6, 8, 12]),
  { id: "rounds", shop: "arms", name: "8 rifle rounds", price: 60, info: "Added to your ammunition", rounds: 8 },
  { id: "extmag", shop: "arms", name: "Extended magazine", price: 350, info: "+2 rounds per magazine on every rifle", extraMag: true },
  wear("teal", "Teal shirt", 80, "shirt", [0.02, 0.5, 0.5]), wear("white", "White linen shirt", 120, "shirt", [0.85, 0.83, 0.78]), wear("black", "Night shirt", 150, "shirt", [0.02, 0.02, 0.03]),
  wear("khaki", "Khaki trousers", 100, "legs", [0.4, 0.28, 0.12]), wear("cream", "Cream trousers", 160, "legs", [0.75, 0.68, 0.5]),
  wear("redshoe", "Red sneakers", 90, "shoe", [0.7, 0.03, 0.03]), wear("blackshoe", "Black loafers", 110, "shoe", [0.02, 0.02, 0.02]),
  wear("cap", "Pink cap", 70, "hat", [0.9, 0.08, 0.4]), wear("hat", "Panama hat", 140, "hat", [0.85, 0.75, 0.5]),
];
export type Inventory = { owned: string[]; car: string; rifle: string; optic: string; worn: Record<string, string>; ammo: number; extMag: boolean };
export type Wallet = { cash: number; inv: Inventory; log: { type: string; amount: number; reason: string; before: number; after: number }[] };
export const starter = (): Inventory => ({ owned: ["coupe", "bolt", "std"], car: "coupe", rifle: "bolt", optic: "std", worn: {}, ammo: 12, extMag: false });
export const item = (id: string) => ITEMS.find(i => i.id === id);

export function parseInventory(raw: unknown): Inventory {
  const d = starter(), r = (raw ?? {}) as Partial<Inventory>;
  const owned = [...new Set([...d.owned, ...(Array.isArray(r.owned) ? r.owned.filter(i => item(i)) : [])])];
  const has = (id: unknown, fallback: string) => (typeof id === "string" && owned.includes(id) ? id : fallback);
  return { owned, car: has(r.car, d.car), rifle: has(r.rifle, d.rifle), optic: has(r.optic, d.optic), extMag: r.extMag === true,
    worn: Object.fromEntries(Object.entries(r.worn ?? {}).filter(([, v]) => owned.includes(v as string))) as Record<string, string>,
    ammo: Number.isInteger(r.ammo) && r.ammo! >= 0 ? r.ammo! : d.ammo };
}
/** Every change to the balance goes through here. Spending more than you have takes only what is there. */
export function transact(w: Wallet, type: string, amount: number, reason: string) {
  const before = w.cash, after = Math.max(0, before + Math.round(amount));
  w.cash = after; w.log = [...w.log, { type, amount: after - before, reason, before, after }].slice(-30);
}
export function buy(w: Wallet, id: string): string {
  const i = item(id);
  if (!i) return "That is not for sale.";
  if (!i.rounds && (w.inv.owned.includes(id) || (i.extraMag && w.inv.extMag))) return "You already own that.";
  if (w.cash < i.price) return `Not enough cash. You need $${i.price - w.cash} more.`;
  transact(w, "purchase", -i.price, i.name);
  if (i.rounds) w.inv.ammo += i.rounds; else if (i.extraMag) w.inv.extMag = true; else w.inv.owned.push(id);
  return `Bought ${i.name}.`;
}
export function equip(inv: Inventory, id: string) {
  const i = item(id);
  if (!i || !inv.owned.includes(id)) return;
  if (i.car) inv.car = id; else if (i.rifle) inv.rifle = id; else if (i.zooms) inv.optic = id; else if (i.wear) inv.worn[i.wear.slot] = id;
}
export const gear = (inv: Inventory) => { const r = item(inv.rifle)!.rifle!; return { ...r, mag: r.mag + (inv.extMag ? 2 : 0), zooms: item(inv.optic)!.zooms!, ammo: inv.ammo }; };
