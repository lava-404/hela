"use client";
import { useEffect, useRef, useState } from "react";
import type { Engine, Quality } from "../game/engine";
import type { Panel } from "../game/story";

export default function Game() {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), stats = useRef<HTMLPreElement>(null);
  const game = useRef<Engine | null>(null);
  const [ready, setReady] = useState(false), [paused, setPaused] = useState(false);
  const [driving, setDriving] = useState(false), [showStats, setStats] = useState(false), [error, setError] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const opened = useRef(0);
  useEffect(() => { opened.current = performance.now(); }, [panel?.title]);
  const [quality, setQuality] = useState<Quality>("medium");

  useEffect(() => {
    let dead = false;
    const q: Quality = matchMedia("(pointer: coarse)").matches ? "low" : "medium";
    setQuality(q);
    import("../game/engine").then(({ createGame }) => {
      if (dead) return;
      game.current = createGame(root.current!, canvas.current!, stats.current!, q, { paused: setPaused, driving: setDriving, panel: setPanel });
      setReady(true);
    }).catch(() => setError("The game couldn't start. Check that WebGL is enabled, then reload."));
    return () => { dead = true; game.current?.dispose(); game.current = null; };
  }, []);

  const btn = (code: string, label: string) => <button data-key={code}>{label}</button>;
  return <div className="game" ref={root}>
    <canvas ref={canvas} />
    <div className="way"><svg className="arrow" viewBox="0 0 24 24" width="44" height="44"><path d="M12 1 22 13h-6v10H8V13H2Z" fill="#ffe14d" stroke="#241a3d" strokeWidth="1.5" /></svg><span className="dist" /></div>
    <div className="toast" aria-live="polite" />
    {panel && <div className={panel.dock ? "brief dock" : "brief"} role="dialog" aria-label={panel.title}><h2>{panel.title}</h2><small>{panel.sub}</small><p>{panel.text}</p>
      {panel.options.map(o => <button key={o.id} onClick={() => { if (performance.now() - opened.current > 400) game.current?.choose(o.id); }}>{o.label}</button>)}</div>}
    <div className="prompt" aria-live="polite" /><div className="flash" />
    {!ready && <p className="note">{error || "Loading the block…"}</p>}
    <header><section><b className="title" /><span className="goal" /></section><b className="cash" /><button data-key="KeyM">Map</button><button onClick={() => game.current?.journal()}>Journal</button><button onClick={() => game.current?.setPaused(true)}>Pause</button></header>
    <pre ref={stats} hidden={!showStats} />
    <p className="hint">{driving ? "WASD drive · Space handbrake · E exit" : "WASD move · Shift run · Space jump · E enter car"} · click to look</p>
    <div className="stick"><i /></div>
    <div className="pad">{btn("KeyE", "Use")}{!driving && btn("ShiftLeft", "Run")}{btn("Space", driving ? "Brake" : "Jump")}</div>
    {paused && <div className="menu"><h2>Paused</h2>
      <label>Graphics <select value={quality} onChange={e => { const q = e.target.value as Quality; setQuality(q); game.current?.setQuality(q); }}>
        <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></label>
      <label><input type="checkbox" checked={showStats} onChange={e => setStats(e.target.checked)} /> Show performance stats</label>
      <button onClick={() => game.current?.setPaused(false)}>Resume</button>
      <button onClick={() => { game.current?.reset(); game.current?.setPaused(false); }}>Reset progress</button></div>}
    <div className="rotate">Turn your phone sideways to play</div>
  </div>;
}
