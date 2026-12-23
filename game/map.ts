// Top-down city map, also used as the scope minimap. Plain canvas, redrawn only while visible.
export type Mark = { x: number; z: number; name: string; info: string; kind: "live" | "goal" | "target" | "shop" };
type Box = { x: number; z: number; w: number; d: number };
type State = { marks: Mark[]; me: { x: number; z: number; angle: number } };
const COLORS = { live: "#35f2e8", goal: "#ffe14d", target: "#ff3b5c", shop: "#48f08b" };
const ICONS = { live: "●", goal: "★", target: "◎", shop: "$" };
const DISTRICTS: [string, number, number, number, number][] = [["WEST END", -48, -48, 20, 96], ["OLD TOWN", -26, -26, 52, 52], ["OCEAN DRIVE", 28, -48, 22, 96]];
const PLACES: [string, number, number][] = [["Corner shop", 9, -9], ["Art Deco flats", -9, 9], ["Neon Club", 9, 9], ["Hotels", 36, 15], ["Lookout", 43, -40], ["Promenade", 46, 0], ["South lot", 0, -40]];

export function createMap(root: HTMLElement, solids: Box[], state: () => State, pick: (m: Mark) => void, close: () => void) {
  const panel = document.createElement("div");
  panel.className = "map"; panel.hidden = true;
  panel.innerHTML = `<canvas></canvas><nav><button data-z="0">Street</button><button data-z="1">District</button><button data-z="2">City</button><button data-z="+">+</button><button data-z="-">−</button><button data-z="x">Close map</button></nav><aside hidden><b></b><span></span><button>Set destination</button></aside>`;
  root.appendChild(panel);
  const canvas = panel.querySelector("canvas")!, card = panel.querySelector("aside")!;
  let scale = 4, cx = 0, cz = 0, selected: Mark | null = null, moved = 0, pinch = 0;
  const points = new Map<number, { x: number; y: number }>();
  const fit = () => Math.min(canvas.clientWidth, canvas.clientHeight) / 122;
  const clamp = (v: number) => Math.max(fit(), Math.min(fit() * 6, v));
  const level = (n: number) => { const me = state().me; scale = fit() * [4.5, 2.2, 1][n]; cx = n === 2 ? 4 : me.x; cz = n === 2 ? 0 : me.z; };

  function draw(c: HTMLCanvasElement, s: number, ox: number, oz: number, labels: boolean) {
    const g = c.getContext("2d")!, w = c.width = c.clientWidth, h = c.height = c.clientHeight;
    const X = (x: number) => w / 2 + (x - ox) * s, Y = (z: number) => h / 2 - (z - oz) * s;
    const rect = (x: number, z: number, rw: number, rd: number, color: string) => { g.fillStyle = color; g.fillRect(X(x - rw / 2), Y(z + rd / 2), rw * s, rd * s); };
    g.fillStyle = "#14102a"; g.fillRect(0, 0, w, h);
    rect(-12, 0, 128, 140, "#3a3358"); rect(77, 0, 50, 140, "#0f5f78"); rect(53, 0, 2, 140, "#7ff5ee"); rect(46.5, 0, 9, 100, "#c99a7a");
    const roads = [[0, 21.5, 52, 9], [0, -21.5, 52, 9], [21.5, 0, 9, 34], [-21.5, 0, 9, 34], [35, 0, 18, 8]];
    for (const [x, z, rw, rd] of roads) rect(x, z, rw + 1, rd + 1, "#b9b0d6");
    for (const [x, z, rw, rd] of roads) rect(x, z, rw, rd, "#5b5480");
    g.strokeStyle = "#ffe9a8"; g.setLineDash([s * 2, s * 2]); g.strokeRect(X(-21.5), Y(21.5), 43 * s, 43 * s);
    for (const b of solids) if (b.w > 2) { rect(b.x + 0.7, b.z - 0.7, b.w, b.d, "#1d1836"); rect(b.x, b.z, b.w, b.d, "#e59ab5"); rect(b.x, b.z, b.w * 0.6, b.d * 0.6, "#f4bccd"); }
    g.strokeStyle = "#35f2e866"; g.setLineDash([6, 6]);
    for (const [, x, z, rw, rd] of DISTRICTS) g.strokeRect(X(x), Y(z + rd), rw * s, rd * s);
    g.setLineDash([]); g.font = "12px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
    if (labels) {
      g.fillStyle = "#35f2e8"; for (const [n, x, z, rw, rd] of DISTRICTS) g.fillText(n, X(x + rw / 2), Y(z + rd) + 12);
      g.fillStyle = "#fff0dc"; for (const [n, x, z] of PLACES) g.fillText(n, X(x), Y(z));
      g.fillText("N ▲", w - 28, 70);
    }
    const { marks, me } = state();
    for (const m of [...marks].sort((a, b) => Number(a.kind === "goal" || a.kind === "target") - Number(b.kind === "goal" || b.kind === "target"))) {
      const big = m.kind === "goal" || m.kind === "target", r = big ? 12 : 9;
      g.beginPath(); g.arc(X(m.x), Y(m.z), r, 0, 7); g.fillStyle = "#14102a"; g.fill(); g.lineWidth = big ? 3 : 2; g.strokeStyle = COLORS[m.kind]; g.stroke();
      g.fillStyle = COLORS[m.kind]; g.fillText(ICONS[m.kind], X(m.x), Y(m.z) + 1);
      if (labels) g.fillText(m.name, X(m.x), Y(m.z) - r - 8);
    }
    g.save(); g.translate(X(me.x), Y(me.z)); g.rotate(me.angle); g.fillStyle = "#fff"; g.strokeStyle = "#ff3d8b"; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, -10); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.fill(); g.stroke(); g.restore();
  }
  const show = (m: Mark | null) => { selected = m; card.hidden = !m; if (m) { card.querySelector("b")!.textContent = m.name; card.querySelector("span")!.textContent = m.info; } };
  panel.querySelector("nav")!.addEventListener("click", e => {
    const z = (e.target as HTMLElement).dataset.z;
    if (z === "x") close(); else if (z === "+") scale = clamp(scale * 1.4); else if (z === "-") scale = clamp(scale / 1.4); else if (z) level(+z);
  });
  card.querySelector("button")!.addEventListener("click", () => { if (selected) pick(selected); });
  canvas.addEventListener("wheel", e => { scale = clamp(scale * (e.deltaY < 0 ? 1.15 : 0.87)); });
  canvas.addEventListener("pointerdown", e => { canvas.setPointerCapture(e.pointerId); points.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (points.size === 1) moved = 0; pinch = 0; });
  canvas.addEventListener("pointermove", e => {
    const p = points.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (points.size === 1) { cx -= dx / scale; cz += dy / scale; return; }
    const [a, b] = [...points.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) scale = clamp(scale * d / pinch); pinch = d; moved = 99;
  });
  const up = (e: PointerEvent) => {
    if (e.type === "pointerup" && points.size === 1 && moved < 8) {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      show(state().marks.find(m => Math.hypot(r.width / 2 + (m.x - cx) * scale - x, r.height / 2 - (m.z - cz) * scale - y) < 22) ?? null);
    }
    points.delete(e.pointerId); pinch = 0;
  };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
  return {
    get open() { return !panel.hidden; },
    toggle(on: boolean) { panel.hidden = !on; points.clear(); show(null); if (on) level(2); },
    refresh() {
      if (panel.hidden) return;
      if (selected) { const m = state().marks.find(k => k.name === selected!.name); if (m) selected = m; }
      draw(canvas, scale, cx, cz, true);
    },
    mini(c: HTMLCanvasElement) { const me = state().me; draw(c, c.clientWidth / 60, me.x - 18, me.z, false); },
  };
}
