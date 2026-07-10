// ============================================================================
//  Sistema de combate (modo solo). Usa combatCore (compartido con el online):
//   - separación de unidades  - pathing por puentes  - targeting
//  Novedad de jugabilidad: las TORRES atacan a las unidades enemigas en rango.
//  El rey está dormido hasta recibir daño o perder una torre corona de su lado.
// ============================================================================
import { spawnParticles, spawnProjectile, spawnUnit, spawnFloater } from '../core/state.js';
import { SANITY, TOWER } from '../config/settings.js';
import { CARDS, CARD_INDEX } from '../config/cards.js';
import { triggerScare, gainSanity } from './sanity.js';
import { distance, acquireTarget, advance, separate, towerAcquire, takeDamage } from './combatCore.js';

/**
 * @param {object} state
 * @param {number} dt
 * @param {{view:{sx:Function,sy:Function}, fx:object}} env
 */
export function updateCombat(state, dt, env) {
  separate(state.units, dt);

  // Longitud fija: las unidades invocadas este frame se procesan en el siguiente.
  const n = state.units.length;
  for (let i = 0; i < n; i++) {
    const u = state.units[i];
    if (!u.dead) updateUnit(state, u, dt, env);
  }

  updateTowers(state, state.ptowers, 'p', dt, env);
  updateTowers(state, state.etowers, 'e', dt, env);
  updateHazards(state, dt, env);

  state.units = state.units.filter((u) => !u.dead);
  state.ptowers = state.ptowers.filter((t) => !t.dead);
  state.etowers = state.etowers.filter((t) => !t.dead);
}

/** Aplica daño con escudo y, si el escudo se rompe justo ahora, FX + sonido. */
function hurt(state, env, target, dmg) {
  const hadShield = target.shield > 0;
  takeDamage(target, dmg);
  if (hadShield && target.shield <= 0) {
    const sx = env.view.sx(target.x), sy = env.view.sy(target.y);
    for (let i = 0; i < 6; i++) spawnParticles(state, sx, sy, '#9cc0ff');
    env.audio?.shieldBreak();
  }
}

function updateUnit(state, u, dt, env) {
  if (u.atkAnim > 0) u.atkAnim = Math.max(0, u.atkAnim - dt);
  if (u.stunT > 0) u.stunT -= dt;
  if (u.slowT > 0) u.slowT -= dt;

  // Edificio: se derrumba al agotar su vida.
  if (u.card.building && u.card.lifetime) {
    u.lifeLeft = (u.lifeLeft ?? u.card.lifetime) - dt;
    if (u.lifeLeft <= 0) { u.dead = true; deathBurst(state, env, u); return; }
  }

  // Trampa: detona (daño de área) al acercarse un enemigo.
  if (u.card.trap) {
    if (state.units.some((e) => !e.dead && e.owner !== u.owner && distance(u, e) < u.card.trap.radius)) {
      const sx = env.view.sx(u.x), sy = env.view.sy(u.y);
      for (const e of state.units) {
        if (!e.dead && e.owner !== u.owner && distance(u, e) < u.card.trap.radius) {
          hurt(state, env, e, u.card.trap.dmg * (u.dmgMult || 1));
          if (e.hp <= 0) { e.dead = true; deathBurst(state, env, e); }
        }
      }
      for (let i = 0; i < 8; i++) spawnParticles(state, sx, sy, '#ff8020');
      state.shake = 7; env.audio?.boom();
      u.dead = true;
    }
    return;
  }

  if (u.stunT > 0) return; // aturdida: no actúa

  if (u.card.spawns) tickSummon(state, u, dt);

  const foeTowers = (u.owner === 'p' ? state.etowers : state.ptowers).filter((t) => !t.dead);
  const foeUnits = state.units.filter((e) => !e.dead && e.owner !== u.owner);
  const target = acquireTarget(u, foeTowers, foeUnits);
  if (!target) return;

  if (distance(u, target) <= u.card.range) {
    u.atkCD -= dt;
    if (u.atkCD <= 0) {
      hurt(state, env, target, u.card.dmg * (u.dmgMult || 1));
      u.atkCD = u.card.atkSpd;
      u.atkAnim = 0.18; // animación de golpe
      const tx = env.view.sx(target.x), ty = env.view.sy(target.y);
      if (u.card.range >= 0.12) spawnProjectile(state, env.view.sx(u.x), env.view.sy(u.y), tx, ty, u.card.color);
      spawnParticles(state, tx, ty, u.card.color);
      spawnFloater(state, tx, ty - 8, '-' + u.card.dmg, u.owner === 'p' ? '#bfe0ff' : '#ffc0c0', 9);
      u.card.building ? env.audio?.cannon() : env.audio?.hit();
      if (target.hp <= 0) resolveKill(state, u, target, env);
    }
  } else if (!u.card.building) { // los edificios no se mueven
    advance(u, target, dt);
  }
}

/** Zonas de veneno: dañan por segundo a las unidades enemigas dentro. */
function updateHazards(state, dt, env) {
  for (let i = state.hazards.length - 1; i >= 0; i--) {
    const h = state.hazards[i];
    h.life -= dt;
    for (const u of state.units) {
      if (!u.dead && u.owner !== h.owner && distance(u, h) < h.radius) {
        hurt(state, env, u, h.dps * dt);
        // Gas verde que se desprende al pisar el veneno (esporádico).
        if (Math.random() < dt * 6) {
          const sx = env.view.sx(u.x) + (Math.random() - 0.5) * 10;
          spawnParticles(state, sx, env.view.sy(u.y) - 4, Math.random() < 0.5 ? '#7cd23c' : '#9be060');
        }
        if (u.hp <= 0) { u.dead = true; deathBurst(state, env, u); }
      }
    }
    if (h.life <= 0) state.hazards.splice(i, 1);
  }
}

/** Invocación: genera unidades pequeñas cada cierto intervalo. */
function tickSummon(state, u, dt) {
  if (u.spawnCD === undefined) u.spawnCD = u.card.spawns.interval;
  u.spawnCD -= dt;
  if (u.spawnCD > 0) return;
  u.spawnCD = u.card.spawns.interval;
  const sub = CARDS[CARD_INDEX[u.card.spawns.card]];
  if (!sub) return;
  for (let i = 0; i < u.card.spawns.count; i++) {
    spawnUnit(state, sub, u.x + (Math.random() - 0.5) * 0.05, u.y + (Math.random() - 0.5) * 0.05, u.owner);
  }
}

/** Las torres disparan a la unidad enemiga más cercana en rango. */
function updateTowers(state, towers, owner, dt, env) {
  const crownsAlive = towers.filter((t) => t.type === 'crown' && !t.dead).length;
  const enemyUnits = state.units.filter((u) => !u.dead && u.owner !== owner);

  for (const t of towers) {
    if (t.dead) continue;

    // El rey despierta si recibe daño o si cae una corona de su lado.
    if (t.type === 'king' && !t.active) {
      if (t.hp < t.max || crownsAlive < 2) t.active = true;
      else continue;
    }

    const stats = TOWER[t.type];
    t.atkCD = Math.max(0, t.atkCD - dt);
    const target = towerAcquire(t, stats.range, enemyUnits);
    if (!target) continue;

    if (t.atkCD <= 0) {
      hurt(state, env, target, stats.dmg);
      t.atkCD = stats.atkSpd;
      const col = owner === 'p' ? '#4090ff' : '#ff4040';
      const tx = env.view.sx(target.x), ty = env.view.sy(target.y);
      spawnProjectile(state, env.view.sx(t.x), env.view.sy(t.y) - 14, tx, ty, col);
      spawnParticles(state, tx, ty, col);
      if (target.hp <= 0) { target.dead = true; deathBurst(state, env, target); }
    }
  }
}

/** Estallido de partículas + sonido al morir una unidad. */
function deathBurst(state, env, unit) {
  const sx = env.view.sx(unit.x), sy = env.view.sy(unit.y);
  spawnParticles(state, sx, sy, unit.card ? unit.card.color : '#aaaaaa');
  spawnParticles(state, sx, sy, '#777777');
  env.audio?.death();
}

/** Consecuencias de que una UNIDAD elimine un objetivo. */
function resolveKill(state, attacker, target, env) {
  target.dead = true;

  if (target.type) { // es torre
    const sx = env.view.sx(target.x), sy = env.view.sy(target.y);
    for (let i = 0; i < 3; i++) spawnParticles(state, sx, sy, '#c8a060');
    state.shake = 9; // sacudida de cámara al caer una torre
    env.audio?.boom();
    if (attacker.owner === 'p') {
      state.crownsP++;
      triggerScare(state, true, env.fx);
      env.fx.msg('¡TORRE DESTRUIDA!', 1.8);
    } else {
      state.crownsE++;
      triggerScare(state, false, env.fx);
      env.fx.msg('💀 Torre caída', 1.8);
    }
  } else {
    deathBurst(state, env, target);
  }

  if (attacker.owner === 'p') gainSanity(state, SANITY.killBonus);
}
