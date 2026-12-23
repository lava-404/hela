// Synthesised ambience and engine note, so there are no audio files to download.
export function createAudio() {
  let ctx: AudioContext | null = null, motor: OscillatorNode, motorGain: GainNode, master: GainNode;
  const start = () => {
    if (ctx) return;
    ctx = new AudioContext(); master = ctx.createGain(); master.connect(ctx.destination);
    motor = ctx.createOscillator(); motor.type = "sawtooth"; motorGain = ctx.createGain(); motorGain.gain.value = 0;
    const f = ctx.createBiquadFilter(); f.frequency.value = 400;
    motor.connect(f).connect(motorGain).connect(master); motor.start();
    const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / d.length);
    const surf = ctx.createBufferSource(); surf.buffer = buf; surf.loop = true;
    const lp = ctx.createBiquadFilter(); lp.frequency.value = 500;
    const g = ctx.createGain(); g.gain.value = 0.08; surf.connect(lp).connect(g).connect(master); surf.start();
  };
  return {
    start,
    drive(on: boolean, speed: number) {
      if (!ctx) return;
      motor.frequency.setTargetAtTime(45 + Math.abs(speed) * 6, ctx.currentTime, 0.05);
      motorGain.gain.setTargetAtTime(on ? 0.12 : 0, ctx.currentTime, 0.1);
    },
    beep() {
      if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.frequency.value = 880; g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g).connect(master); o.start(); o.stop(t + 0.2);
    },
    shot() {
      if (!ctx) return;
      const n = ctx.sampleRate / 4, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n / 8));
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = buf; g.gain.value = 0.35; s.connect(g).connect(master); s.start();
    },
    chime(head: boolean) {
      if (!ctx) return;
      (head ? [1320, 1980] : [220]).forEach((f, i) => {
        const o = ctx!.createOscillator(), g = ctx!.createGain(), t = ctx!.currentTime + i * 0.09;
        o.frequency.value = f; o.type = head ? "triangle" : "square"; g.gain.setValueAtTime(head ? 0.18 : 0.1, t); g.gain.exponentialRampToValueAtTime(0.001, t + (head ? 0.35 : 0.15));
        o.connect(g).connect(master); o.start(t); o.stop(t + 0.4);
      });
    },
    thud() {
      if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.2);
      g.gain.setValueAtTime(0.4, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.connect(g).connect(master); o.start(); o.stop(t + 0.26);
    },
    mute(m: boolean) { if (ctx) void (m ? ctx.suspend() : ctx.resume()); },
    dispose() { void ctx?.close(); ctx = null; },
  };
}
