import { ITEMS, buy, equip, gear, item, parseInventory, starter, transact, type Wallet } from "./economy";
// Missions, people, dialogue and progress. Pure data and logic: no rendering imports.
type XZ = [number, number];
export type Step = { text: string; kind: "enterCar" | "interact" | "arrive" | "snipe"; at?: XZ; inCar?: boolean; prompt?: string; take?: boolean; drop?: boolean; board?: string; leave?: boolean };
export type Mission = { id: string; title: string; giver: string; brief: string; reward: number; requires: string[]; friend?: number; limit?: number; repeat?: boolean; steps: Step[] };
export type Panel = { dock?: boolean; preview?: string; title: string; sub: string; text: string; options: { id: string; label: string }[] };

const car: Step = { text: "Get into your car", kind: "enterCar" };
const use = (text: string, at: XZ, prompt: string, more: Partial<Step> = {}): Step => ({ text, at, prompt, kind: "interact", ...more });
const go = (text: string, at: XZ, more: Partial<Step> = {}): Step => ({ text, at, kind: "arrive", inCar: true, ...more });
const m = (id: string, title: string, giver: string, reward: number, brief: string, steps: Step[], more: Partial<Mission> = {}): Mission => ({ id, title, giver, reward, brief, steps, requires: [], ...more });

export const NPCS = [
  // a: how are you, happening, what do you do, live here, this place, hang out
  { id: "rico", name: "Rico", job: "Fixer", at: [-3, -26.5] as XZ, bio: "Knows who needs what moved.", tip: [-31, 30] as XZ,
    hi: ["There you are.", "Good timing.", "Talk to me."],
    a: ["Busy. Busy is good.", "Somebody always needs something carried.", "I connect people. For a fee.", "Close enough to hear the gossip.", "Loud, pink and profitable.", "Me? Hang out? Ask when I know you."],
    secret: "Quiet lot up north-west. I leave things there. I marked it." },
  { id: "marisol", name: "Marisol", job: "Shopkeeper", at: [6, -15.4] as XZ, bio: "Runs the corner shop her mother opened.", tip: [0, 0] as XZ,
    hi: ["Hi, love.", "Back again?", "Come in out of the glare."],
    a: ["Tired feet, good day.", "The club ran late. I heard every song.", "I sell cold drinks and hot advice.", "Upstairs, over the awning.", "It's noisy. I'd miss it in a week.", "After closing, maybe. Bring ice."],
    secret: "Stand between the four buildings at dusk. All the neon at once. I marked it." },
  { id: "dev", name: "Dev", job: "Taxi driver", at: [14, -27] as XZ, bio: "Night shifts, strong coffee.", tip: [42, -40] as XZ,
    hi: ["Need a ride? Kidding.", "Hey, road buddy.", "Meter's off. What's up?"],
    a: ["Running on coffee.", "Traffic. Same loop, same van.", "I drive people who won't stop talking.", "Across town. Too far for this shift.", "Good corners, bad parking.", "On my break, sure. It's a short one."],
    secret: "South end of the promenade is the best place to take a break. Marked." },
  { id: "june", name: "June", job: "Photographer", at: [44, -18] as XZ, bio: "Student shooting a portfolio about the coast.", tip: [44, 40] as XZ,
    hi: ["Oh, hey!", "The light is perfect right now.", "Don't move. Okay, move."],
    a: ["Excited. Nervous. Mostly excited.", "Golden hour. It's always golden hour here.", "I take photos and pretend it's a career.", "A tiny room with a huge window.", "Every wall is a backdrop.", "Yes! You can carry my spare lens."],
    secret: "North end of the promenade. The sea goes pink there. Marked." },
  { id: "theo", name: "Theo", job: "Retired fisherman", at: [43, 26] as XZ, bio: "Forty years at sea, now watches it.", tip: [-31, -1] as XZ,
    hi: ["Afternoon.", "Sit a while.", "Tide's turning."],
    a: ["Knees complain. I don't listen.", "The gulls are planning something.", "Nothing, very carefully.", "Behind the hotel, before it was a hotel.", "Used to be all nets and sheds.", "Walk with me sometime. Slowly."],
    secret: "My old net shed stood on the west side. Marked it for you." },
  { id: "vex", name: "Vex", job: "Contact", at: [24, -34] as XZ, bio: "Keeps a bar open in a town that taxes it twice.", tip: [43, -40] as XZ,
    hi: ["Keep your voice down.", "You're Rico's runner.", "Walk with me."],
    a: ["Squeezed.", "Vantor's crew is collecting from every door.", "I run a bar. I'd like to keep running it.", "Above the bar. That's the problem.", "Pretty from the front.", "When Vantor's gone, drinks are on me."],
    secret: "The lifeguard lookout sees the whole south lot. Marked." },
];
const Q = ["How are you?", "What's happening around here?", "What do you do?", "Do you live around here?", "What do you think of this place?", "Want to hang out?"];

export const MISSIONS: Mission[] = [
  m("first-delivery", "The First Delivery", "rico", 500, "A package is waiting across on the west side. Run it down to the promenade. Take your car.",
    [car, use("Collect the package", [-31, -1], "collect the package", { take: true }), use("Deliver to the promenade", [41, 0], "deliver the package", { inCar: true, drop: true })]),
  m("quick-run", "The Quick Run", "rico", 300, "Client's waiting up north-west. Forty-five seconds once you say yes.",
    [car, go("Reach the drop", [-31, 30])], { requires: ["first-delivery"], limit: 45 }),
  m("late-pickup", "Late Night Pickup", "marisol", 250, "Dev's cab broke down. Pick him up and take him to the north-west lot.",
    [car, use("Pick up Dev", [14, -27], "pick up Dev", { inCar: true, board: "Dev" }), go("Drive Dev to the lot", [-31, 30], { leave: true })]),
  m("lost-property", "Lost Property", "june", 200, "I lost my lens cap. Try the bench by the shop, then the south boardwalk.",
    [use("Check the bench", [-10, -14.8], "search the bench"), use("Search the boardwalk", [44, -32], "pick up the lens cap", { take: true }), use("Return it to June", [44, -18], "give June the lens cap", { drop: true })]),
  m("photos", "Street Photographer", "june", 350, "Three shots for my portfolio: the neon centre, the west lot, the north promenade.",
    [use("Photograph the neon centre", [0, 0], "take a photo"), use("Photograph the west lot", [-31, -1], "take a photo"), use("Photograph the north promenade", [44, 40], "take a photo")], { requires: ["lost-property"] }),
  m("favour", "A Favour for a Friend", "theo", 220, "Marisol's holding bait for me. Fetch it, would you?",
    [use("Collect the bait from Marisol", [6, -15.4], "collect Theo's bait", { take: true }), use("Bring it to Theo", [43, 26], "hand over the bait", { drop: true })], { friend: 1 }),
  m("quiet-deal", "The Quiet Deal", "vex", 600, "Cass Vantor is squeezing my bar. He meets his crew on the south lot. Take the lookout. Only Vantor, marked in red. A clean head shot pays extra. Hit anyone else and we're done.",
    [use("Set up at the lookout", [43, -40], "take the sniper position"), { text: "Take out the marked target: Cass Vantor", kind: "snipe", at: [43, -40] }], { requires: ["first-delivery"] }),
  m("contract", "Repeat Contract", "vex", 400, "Another of Vantor's people is back on the south lot. Same rules. Bring your own rounds.",
    [use("Set up at the lookout", [43, -40], "take the sniper position"), { text: "Take out the marked target", kind: "snipe", at: [43, -40] }], { requires: ["quiet-deal"], repeat: true }),
  m("cruise", "Coastal Cruise", "theo", 400, "Drive me down the shore. South end, then all the way north.",
    [car, use("Pick up Theo", [43, 26], "help Theo aboard", { inCar: true, board: "Theo" }), go("Cruise to the south end", [42, -40]), go("Cruise to the north end", [42, 40], { leave: true })], { requires: ["favour"], friend: 2 }),
];

export const LEVELS = ["Stranger", "Acquaintance", "Friend", "Close Friend"];
export const levelOf = (points: number) => (points >= 60 ? 3 : points >= 30 ? 2 : points >= 10 ? 1 : 0);
type Save = Wallet & { v: 3; done: string[]; failed: string[]; active: { id: string; step: number } | null; rel: Record<string, number>; seen: string[] };
export type Store = { getItem(k: string): string | null; setItem(k: string, v: string): void };
const KEY = "hela-save", fresh = (): Save => ({ v: 3, cash: 0, inv: starter(), log: [], done: [], failed: [], active: null, rel: {}, seen: [] });

/** Reads a save, upgrading version 1 (Stage 4) without losing anything. */
export function parseSave(raw: string | null): Save {
  try {
    const s = JSON.parse(raw ?? "");
    if (![1, 2, 3].includes(s.v) || !Number.isFinite(s.cash) || s.cash < 0) return fresh();
    const list = (a: unknown) => (Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : []);
    const found = MISSIONS.find(x => x.id === s.active?.id), step = s.active?.step;
    const rel = Object.fromEntries(Object.entries(s.rel ?? {}).filter(([, v]) => Number.isFinite(v))) as Record<string, number>;
    if (s.v === 1 && list(s.done).includes("first-delivery")) rel.rico = 20;
    return { v: 3, cash: Math.floor(s.cash), inv: parseInventory(s.inv), log: Array.isArray(s.log) ? s.log : [], done: list(s.done), failed: list(s.failed), rel, seen: list(s.seen),
      active: found && Number.isInteger(step) && step >= 0 && step < found.steps.length ? { id: found.id, step } : null };
  } catch { return fresh(); }
}

export function createStory(store: Store, notify: (text: string) => void) {
  let save = fresh(), timeLeft = 0, tip: XZ | null = null, greet = 0;
  try { save = parseSave(store.getItem(KEY)); } catch { /* storage blocked */ }
  const write = () => { try { store.setItem(KEY, JSON.stringify(save)); } catch { /* progress lasts this visit */ } };
  const active = () => MISSIONS.find(x => x.id === save.active?.id);
  const level = (id: string) => levelOf(save.rel[id] ?? 0);
  const like = (id: string, pts: number) => {
    const before = level(id);
    save.rel[id] = Math.max(0, Math.min(80, (save.rel[id] ?? 0) + pts));
    if (level(id) > before) notify(`${NPCS.find(n => n.id === id)!.name}: you are now ${LEVELS[level(id)]}`);
  };
  /** Points count once per topic, so repeating a chat earns nothing. */
  const once = (key: string, id: string, pts: number) => { if (!save.seen.includes(key)) { save.seen.push(key); like(id, pts); write(); } };
  const open = (x: Mission) => (x.repeat || !save.done.includes(x.id)) && x.requires.every(r => save.done.includes(r)) && level(x.giver) >= (x.friend ?? 0);
  const end = (failed: boolean) => { const x = active(); if (!x) return; if (failed) save.failed.push(x.id); save.active = null; write(); };

  const chat = (id: string, text?: string): Panel => {
    const n = NPCS.find(p => p.id === id)!, lv = level(id);
    const options = Q.map((label, i) => ({ id: `ask:${id}:${i}`, label }));
    for (const x of MISSIONS) if (x.giver === id && open(x) && !save.active) options.unshift({ id: `offer:${x.id}`, label: `Job: ${x.title} ($${x.reward})` });
    if (lv >= 2) options.push({ id: `secret:${id}`, label: "Know any good spots?" }, { id: `gift:${id}`, label: "Could you do me a favour?" });
    if (lv >= 3) options.push({ id: `close:${id}`, label: "Tell me something about you." });
    options.push({ id: "close", label: "See you." });
    return { title: n.name, sub: `${n.job} · ${LEVELS[lv]} (${save.rel[id] ?? 0})`, text: text ?? n.hi[greet++ % n.hi.length], options };
  };
  const journal = (): Panel => {
    const lines = MISSIONS.map(x => {
      const state = save.active?.id === x.id ? "Active" : save.done.includes(x.id) ? "Completed" : !open(x) ? "Locked" : save.failed.includes(x.id) ? "Failed, retry" : "Available";
      return `${state}: ${x.title} (${NPCS.find(n => n.id === x.giver)!.name})`;
    });
    const people = NPCS.map(n => `${n.name}: ${LEVELS[level(n.id)]}`);
    return { title: "Journal", sub: `$${save.cash}`, text: [...lines, "", ...people].join("\n"),
      options: [...(save.active ? [{ id: "abandon", label: "Abandon active mission" }] : []), { id: "close", label: "Close" }] };
  };

  /** The next story contact when nothing is active. Friendship-gated jobs still point at their giver. */
  const next = () => (save.active ? undefined : MISSIONS.find(x => !x.repeat && open(x)) ?? MISSIONS.find(x => !x.repeat && !save.done.includes(x.id) && x.requires.every(r => save.done.includes(r))));
  const PLACE: Record<string, string> = { rico: "by your parking spot", marisol: "outside the corner shop", dev: "at the south taxi stand", june: "on the promenade", theo: "on the north promenade", vex: "at the south lot" };
  const guide = () => { const x = next(); if (!x) return null; const n = NPCS.find(p => p.id === x.giver)!; return { id: n.id, ready: open(x), mission: x.id, text: `Meet ${n.name} ${PLACE[n.id]}` }; };

  const names = { dealer: "Coastline Motors", arms: "Harbor Outfitters", clothes: "Pastel Threads" } as const;
  const shop = (id: keyof typeof names, note = "Pick something to preview it."): Panel => ({ dock: true, title: names[id], sub: `Cash $${save.cash}${id === "arms" ? ` · ${save.inv.ammo} rounds` : ""}`, text: note,
    options: [...ITEMS.filter(i => i.shop === id).map(i => {
      const i2 = save.inv, on = [i2.car, i2.rifle, i2.optic, ...Object.values(i2.worn)].includes(i.id);
      const own = i2.owned.includes(i.id) || (i.extraMag && i2.extMag);
      return { id: `view:${i.id}`, label: `${i.name} · ${on ? "Equipped" : own ? "Owned" : `$${i.price}`}` };
    }), { id: "close", label: "Leave" }] });
  const view = (id: string, confirm = false): Panel => {
    const i = item(id)!, own = save.inv.owned.includes(id) || (!!i.extraMag && save.inv.extMag);
    const options = own && !i.rounds ? (i.extraMag ? [] : [{ id: `equip:${id}`, label: i.car ? "Retrieve this car" : "Equip" }])
      : [{ id: `${confirm ? "buy" : "confirm"}:${id}`, label: confirm ? `Confirm: pay $${i.price}` : `Buy for $${i.price}` }];
    return { dock: true, preview: id, title: i.name, sub: `Cash $${save.cash}`, text: i.info, options: [...options, { id: `shop:${i.shop}`, label: "Back" }] };
  };

  return {
    shop, inv: () => save.inv, gear: () => gear(save.inv),
    spendRound() { if (save.inv.ammo > 0) { save.inv.ammo--; write(); } },
    penalty() { if (save.cash <= 0) return; transact(save, "penalty", -2, "Collision"); notify("-$2 Collision penalty"); write(); },
    guide, chat, journal, active, level,
    get cash() { return save.cash; }, get step() { return save.active?.step ?? 0; }, get timeLeft() { return timeLeft; }, get tip() { return tip; },
    current: () => active()?.steps[save.active!.step],
    available: (npc: string) => !save.active && MISSIONS.some(x => x.giver === npc && open(x)),
    holding: () => (active()?.steps.slice(0, save.active!.step) ?? []).reduce((h, s) => (s.take ? true : s.drop ? false : h), false),
    passenger: () => (active()?.steps.slice(0, save.active!.step) ?? []).reduce((p, s) => (s.board ?? (s.leave ? "" : p)), ""),
    clearTip() { tip = null; },
    /** Resolves a shot during the sniper step. Only the named target can complete it. */
    shot(hit: { role: string; head: boolean } | null): Panel | null {
      const x = active();
      if (!x || x.steps[save.active!.step].kind !== "snipe") return null;
      if (!hit) { notify("Missed."); return null; }
      if (hit.role === "civilian" || hit.role === "friend") { transact(save, "penalty", -150, "Bystander hit"); like(x.giver, -5); end(true); notify("You hit a bystander. Mission failed, -$150."); return null; }
      if (hit.role !== "target") { notify("That's crew, not Vantor."); return null; }
      if (hit.head) transact(save, "bonus", 250, "Precision");
      this.advance(); notify(`Target down. +$${x.reward}${hit.head ? " and +$250 precision bonus" : ""}`);
      return chat(x.giver, hit.head ? "One shot, clean. The bar's mine again. You'll hear from me." : "It's done. The bar breathes again. You'll hear from me.");
    },
    outOfAmmo() { if (active()?.steps[save.active!.step].kind === "snipe") { end(true); notify("Out of ammunition. Ask Vex to retry."); } },
    advance() {
      const x = active(); if (!x) return;
      if (++save.active!.step >= x.steps.length) {
        save.active = null; save.done.push(x.id); save.failed = save.failed.filter(f => f !== x.id); transact(save, "mission", x.reward, x.title);
        notify(`Mission complete: ${x.title}  +$${x.reward}`); like(x.giver, 20);
        const g = guide(); if (g) notify(`Next: ${g.text}`);
      }
      write();
    },
    tick(dt: number) { if (active()?.limit && (timeLeft -= dt) <= 0) { notify("Time's up. Ask again to retry."); end(true); } },
    /** Handles a panel button and returns the next panel, or null to close. */
    choose(option: string): Panel | null {
      const [kind, id, i] = option.split(":");
      if (kind === "shop") return shop(id as keyof typeof names);
      if (kind === "view" || kind === "confirm") return view(id, kind === "confirm");
      if (kind === "buy") { const msg = buy(save, id); write(); notify(msg); return shop(item(id)!.shop, msg); }
      if (kind === "equip") { equip(save.inv, id); write(); return shop(item(id)!.shop, `${item(id)!.name} equipped.`); }
      if (kind === "ask") {
        const n = NPCS.find(p => p.id === id)!; once(option, id, 3);
        const p = chat(id, n.a[+i]);
        if (i === "4" || i === "5") p.options = [{ id: `nice:${id}:${i}`, label: i === "4" ? "I like it here too." : "I'd like that." }, { id: `rude:${id}:${i}`, label: i === "4" ? "Seems dull to me." : "Actually, forget it." }];
        return p;
      }
      if (kind === "nice") { once(option, id, 5); return chat(id, "That's good to hear."); }
      if (kind === "rude") { once(option, id, -4); return chat(id, "Oh. Right."); }
      if (kind === "secret") { const n = NPCS.find(p => p.id === id)!; tip = n.tip; return chat(id, n.secret); }
      if (kind === "gift") {
        if (save.seen.includes(option)) return chat(id, "I already helped you out. My turn to need one.");
        transact(save, "friendship", 75, "Favour"); once(option, id, 2); return chat(id, "Here's $75. Pay it forward.");
      }
      if (kind === "close") return id ? chat(id, `${NPCS.find(p => p.id === id)!.bio} Not many people ask.`) : null;
      if (kind === "offer") { const x = MISSIONS.find(q => q.id === id)!; return { title: x.title, sub: `Pays $${x.reward}`, text: x.brief, options: [{ id: `accept:${id}`, label: "Accept" }, { id: "close", label: "Not now" }] }; }
      if (kind === "accept") { const x = MISSIONS.find(q => q.id === id)!; if (!save.active && open(x)) { save.active = { id, step: 0 }; if (x.giver === "vex") save.inv.ammo = Math.max(save.inv.ammo, 6); timeLeft = x.limit ?? 0; tip = null; write(); } return null; }
      if (kind === "abandon") { end(false); notify("Mission abandoned. You can take it again."); return null; }
      return null;
    },
    resume() { timeLeft = active()?.limit ?? 0; },
    reset() { save = fresh(); tip = null; write(); },
  };
}
