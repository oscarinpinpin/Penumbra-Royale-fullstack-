// ============================================================================
//  Sonido sintetizado con Web Audio (sin archivos): SFX de combate/UI y una
//  música ambiental cuya tensión sube con la pérdida de cordura. Singleton.
//  Debe reanudarse tras un gesto del usuario (política de autoplay).
// ============================================================================
function createAudio() {
  let ctx = null;
  let master = null;
  let music = null;
  let muted = false;
  let lastHit = 0;

  function ensure() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  }
  function resume() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); }

  function tone(freq, dur, type = 'sine', vol = 0.3, slideTo = null) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol = 0.3, lp = 2000) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    const buf = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur);
  }

  return {
    resume,
    isMuted: () => muted,
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.5; },

    click() { resume(); tone(660, 0.05, 'square', 0.10); },
    deploy() { resume(); noise(0.16, 0.15, 1100); tone(190, 0.18, 'sine', 0.16, 110); },
    heal() { resume(); tone(520, 0.3, 'sine', 0.16, 900); },
    hit() {
      resume();
      const now = ctx ? ctx.currentTime : 0;
      if (now - lastHit < 0.045) return; // evita saturar
      lastHit = now;
      tone(320, 0.05, 'square', 0.07, 220);
    },
    death() { resume(); noise(0.22, 0.12, 850); },
    boom() { resume(); tone(95, 0.5, 'sine', 0.4, 42); noise(0.45, 0.22, 480); },
    // --- SFX de jugabilidad 9 ---
    poison() { resume(); noise(0.6, 0.10, 3800); tone(240, 0.5, 'sine', 0.05, 180); }, // siseo tóxico
    cannon() { resume(); tone(140, 0.08, 'square', 0.22, 70); noise(0.09, 0.20, 2600); }, // "clank" metálico
    stun() { resume(); tone(880, 0.18, 'triangle', 0.14, 1400); tone(1320, 0.12, 'sine', 0.08); }, // destello agudo
    shieldUp() { resume(); tone(420, 0.28, 'sine', 0.14, 760); }, // energía que envuelve
    shieldBreak() { resume(); [1400, 1000, 700].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'triangle', 0.12, f * 0.7), i * 45)); noise(0.18, 0.14, 5200); }, // cristal roto
    win() { resume(); [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.22), i * 130)); },
    lose() { resume(); [392, 330, 247].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sawtooth', 0.18, f * 0.8), i * 200)); },

    startMusic() {
      ensure();
      if (!ctx || music) return;
      const t = ctx.currentTime;
      const o1 = ctx.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55;
      const o2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 82.5;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 280;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 2);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13;
      const lg = ctx.createGain(); lg.gain.value = 35;
      lfo.connect(lg); lg.connect(f.frequency);
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(master);
      o1.start(t); o2.start(t); lfo.start(t);
      music = { o1, o2, f, g, lfo };
    },
    stopMusic() {
      if (!ctx || !music) return;
      const m = music; music = null;
      const t = ctx.currentTime;
      try { m.g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); } catch { /* noop */ }
      setTimeout(() => { try { m.o1.stop(); m.o2.stop(); m.lfo.stop(); } catch { /* noop */ } }, 700);
    },
    /** tension 0..1: sube corte del filtro, detune y volumen. */
    setTension(x) {
      if (!ctx || !music) return;
      const c = Math.max(0, Math.min(1, x));
      const t = ctx.currentTime;
      music.f.frequency.setTargetAtTime(260 + c * 950, t, 0.5);
      music.o1.frequency.setTargetAtTime(55 + c * 16, t, 0.5);
      music.g.gain.setTargetAtTime(0.045 + c * 0.06, t, 0.5);
    },
  };
}

/** Instancia única compartida por todo el cliente. */
export const audio = createAudio();
