// ============================================================================
//  Controlador del motor para React: reutiliza los sistemas puros (economía, IA,
//  combate, cordura, render) del juego original SIN acoplarse al DOM. React monta
//  el <canvas>, recibe el HUD por callback y envía la entrada por métodos.
// ============================================================================
import { RULES, SANITY, ARENA } from './config/settings.js';
import { CARDS } from './config/cards.js';
import { createState, dist, spawnUnit, spawnParticles } from './core/state.js';
import { createLoop } from './core/loop.js';
import { updateEconomy } from './systems/economy.js';
import { updateAI } from './systems/ai.js';
import { updateCombat } from './systems/combat.js';
import { updateSanity, tickScareCooldown, gainSanity, triggerScare } from './systems/sanity.js';
import { deployPositions } from './systems/combatCore.js';
import { levelMultiplier } from './config/progression.js';
import { draw } from './render/renderer.js';

export function createEngine(canvas, opts = {}) {
  const g = canvas.getContext('2d');
  const audio = opts.audio || null;
  const onHud = opts.onHud || (() => {});
  const onEnd = opts.onEnd || (() => {});
  const onScare = opts.onScare || (() => {});
  const cardLevels = opts.cardLevels || {};
  const difficulty = opts.difficulty ?? 1;
  const mult = (id) => levelMultiplier(cardLevels[id] || 1);

  const view = {
    W: 0, H: 0, arenaTop: ARENA.topMargin, arenaH: 0,
    sx(x) { return x * this.W; },
    sy(y) { return this.arenaTop + y * this.arenaH; },
  };
  let state = createState(opts.deck);
  let selCard = -1;
  let msg = null, msgT = 0;

  const fx = {
    msg: (text, dur) => { msg = text; msgT = dur; },
    flashScare: () => onScare(),
    spawnGhost: () => { /* efecto visual opcional del cliente React */ },
  };
  const env = { view, fx, audio };

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const cssW = canvas.clientWidth || 800;
    const cssH = canvas.clientHeight || 600;
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    view.W = cssW; view.H = cssH;
    view.arenaTop = ARENA.topMargin;
    view.arenaH = cssH - ARENA.bottomMargin - ARENA.topMargin;
  }

  function emitHud() {
    onHud({
      elixir: state.elixir, sanity: state.sanity, time: Math.max(0, state.time),
      hand: state.hand.slice(), next: state.deck[state.di % state.deck.length], selCard,
      crownsP: state.crownsP, crownsE: state.crownsE,
      msg: msgT > 0 ? msg : null,
      ptowers: state.ptowers.map((t) => ({ id: t.id, hp: t.hp, max: t.max })),
      etowers: state.etowers.map((t) => ({ id: t.id, hp: t.hp, max: t.max })),
    });
  }

  function update(dt) {
    if (state.phase !== 'playing') return;
    state.time -= dt;
    if (msgT > 0) msgT -= dt;
    updateEconomy(state, dt);
    updateAI(state, dt, { difficulty });
    updateCombat(state, dt, env);
    updateSanity(state, dt);
    tickScareCooldown(state, dt);
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);

    const pKing = state.ptowers.some((t) => t.type === 'king');
    const eKing = state.etowers.some((t) => t.type === 'king');
    if (state.time <= 0 || !pKing || !eKing) { finish(pKing, eKing); return; }
    emitHud();
  }

  function render() { draw(g, state, view); }
  const loop = createLoop({ update, render });

  function finish(pKing, eKing) {
    if (state.phase === 'end') return;
    state.phase = 'end';
    loop.stop();
    let result;
    if (!eKing && !pKing) result = 'draw';
    else if (!eKing) result = 'win';
    else if (!pKing) result = 'lose';
    else result = state.crownsP > state.crownsE ? 'win' : state.crownsP < state.crownsE ? 'lose' : 'draw';
    audio?.stopMusic?.();
    if (result === 'win') audio?.win?.(); else if (result === 'lose') audio?.lose?.();
    onEnd({
      result, crownsFor: state.crownsP, crownsAgainst: state.crownsE,
      sanity: Math.floor(state.sanity),
      durationSec: Math.floor(RULES.matchDuration - state.time), difficulty,
    });
  }

  // ---- entrada ----
  function toArena(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / rect.width;
    const canvasPx = (clientY - rect.top) / rect.height * view.H;
    return { nx, ny: (canvasPx - view.arenaTop) / view.arenaH };
  }

  function selectCard(i) {
    const card = CARDS[state.hand[i]];
    if (!card) return;
    if (card.cost > state.elixir && selCard !== i) { fx.msg('Elixir insuficiente', 1); emitHud(); return; }
    selCard = selCard === i ? -1 : i;
    emitHud();
  }

  function setAim(clientX, clientY) {
    const { nx, ny } = toArena(clientX, clientY);
    state.aim = { x: nx, y: ny };
  }

  function handleTap(clientX, clientY) {
    if (state.phase !== 'playing' || selCard < 0) return;
    const { nx, ny } = toArena(clientX, clientY);
    const card = CARDS[state.hand[selCard]];
    if (state.elixir < card.cost) { fx.msg('Elixir insuficiente', 1); emitHud(); return; }

    if (card.isSpell) {
      const y = Math.max(0, Math.min(ny, 1));
      if (!castSpell(card, nx, y)) return;
    } else {
      if (ny < RULES.deployZoneY) { fx.msg('¡Solo tu mitad inferior!', 1.2); emitHud(); return; }
      const y = Math.min(ny, 0.98);
      const m = mult(card.id);
      for (const pos of deployPositions(nx, y, card.count || 1)) spawnUnit(state, card, pos.x, pos.y, 'p', m);
      audio?.deploy?.();
    }
    state.elixir -= card.cost;
    state.hand[selCard] = state.deck[state.di % state.deck.length];
    state.di++; selCard = -1;
    emitHud();
  }

  function castSpell(card, x, y) {
    const sx = view.sx(x), sy = view.sy(y);
    if (card.effect === 'poison') {
      state.hazards.push({ x, y, radius: card.range, dps: card.dps * mult(card.id), life: card.duration, maxLife: card.duration, owner: 'p' });
      for (let i = 0; i < 3; i++) spawnParticles(state, sx, sy, '#7cd23c');
      audio?.poison?.(); return true;
    }
    if (card.effect === 'shield') {
      let n = 0; const amt = card.amount * mult(card.id);
      for (const u of state.units) if (!u.dead && u.owner === 'p' && dist({ x, y }, u) < card.range) { u.shield = (u.shield || 0) + amt; n++; }
      if (!n) { fx.msg('Sin aliados cerca', 1); emitHud(); return false; }
      spawnParticles(state, sx, sy, '#80a0e0'); audio?.shieldUp?.(); return true;
    }
    if (card.effect === 'stun' || card.effect === 'slow') {
      const foes = state.units.filter((u) => !u.dead && u.owner === 'e' && dist({ x, y }, u) < card.range);
      if (!foes.length) { fx.msg('Sin enemigos en el área', 1); emitHud(); return false; }
      for (const u of foes) {
        if (card.effect === 'stun') u.stunT = Math.max(u.stunT || 0, card.duration);
        else u.slowT = Math.max(u.slowT || 0, card.duration);
      }
      spawnParticles(state, sx, sy, card.color);
      card.effect === 'stun' ? audio?.stun?.() : audio?.deploy?.(); return true;
    }
    if (card.heal) {
      const allies = [...state.ptowers, ...state.units.filter((u) => !u.dead && u.owner === 'p')];
      let healed = 0;
      for (const t of allies) if (dist({ x, y }, t) < card.range) { const cap = t.max ?? t.maxHp; if (t.hp < cap) { t.hp = Math.min(cap, t.hp + card.heal); healed++; } }
      if (!healed) { fx.msg('Sin aliados que curar', 1); emitHud(); return false; }
      spawnParticles(state, sx, sy, '#40d080'); audio?.heal?.(); return true;
    }
    // daño directo (Explosión)
    const targets = [...state.etowers, ...state.units.filter((u) => !u.dead && u.owner === 'e')];
    let hit = null, hd = Infinity;
    for (const t of targets) { const d = dist({ x, y }, t); if (d < card.range && d < hd) { hd = d; hit = t; } }
    if (!hit) { fx.msg('Fuera de rango', 1); emitHud(); return false; }
    hit.hp -= card.dmg * mult(card.id);
    spawnParticles(state, view.sx(hit.x), view.sy(hit.y), '#ffaa20'); audio?.hit?.();
    if (hit.hp <= 0) { hit.dead = true; gainSanity(state, SANITY.killBonus); if (hit.type) { state.crownsP++; triggerScare(state, true, fx); } }
    return true;
  }

  return {
    start() { resize(); state = createState(opts.deck); selCard = -1; msgT = 0; loop.stop(); loop.start(); audio?.startMusic?.(); emitHud(); },
    stop() { loop.stop(); audio?.stopMusic?.(); },
    resize, handleTap, setAim, selectCard,
    getState: () => state,
  };
}
