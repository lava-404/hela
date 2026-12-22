"use client";
import { useEffect, useRef, useState } from "react";
import type { Engine, Quality } from "../game/engine";

export default function Game() {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), stats = useRef<HTMLPreElement>(null);
  const game = useRef<Engine | null>(null);
  const [ready, setReady] = useState(false), [paused, setPaused] = useState(false);
  const [driving, setDriving] = useState(false), [showStats, setStats] = useState(false), [error, setError] = useState("");
  const [quality, setQuality] = useState<Quality>("medium");

  useEffect(() => {
    let dead = false;
    const q: Quality = matchMedia("(pointer: coarse)").matches ? "low" : "medium";
    setQuality(q);
    import("../game/engine").then(({ createGame }) => {
      if (dead) return;
      game.current = createGame(root.current!, canvas.current!, stats.current!, q, { paused: setPaused, driving: setDriving });
      setReady(true);
    }).catch(() => setError("The game couldn't start. Check that WebGL is enabled, then reload."));
    return () => { dead = true; game.current?.dispose(); game.current = null; };
  }, []);

  const btn = (code: string, label: string) => <button data-key={code}>{label}</button>;
  return <div className="game" ref={root}>
    <canvas ref={canvas} />
    <div className="way"><i className="arrow">▲</i><span className="dist" /></div>
    <div className="toast" aria-live="polite" />
    <div className="brief"><h2>Rico</h2><p>A package is waiting on the far corner of the block. Collect it and run it down to the promenade. Take your car.</p><p>Pays $500</p><button data-key="KeyE">Accept job</button></div>
    <div className="prompt" aria-live="polite" /><div className="flash" />
    {!ready && <p className="note">{error || "Loading the block…"}</p>}
    <header><section><b className="title" /><span className="goal" /></section><b className="cash" /><button onClick={() => game.current?.setPaused(true)}>Pause</button></header>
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
