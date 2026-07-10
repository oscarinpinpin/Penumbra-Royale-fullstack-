// ============================================================================
//  Núcleo de combate COMPARTIDO entre el modo solo (combat.js) y el online
//  (server/match.mjs). Son funciones puras de movimiento/targeting, sin DOM ni
//  estado de bando, para que la jugabilidad sea idéntica en ambos modos.
// ============================================================================
import { ARENA, RULES } from '../config/settings.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Distancia euclídea entre dos puntos {x,y}. */
export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Objetivo más cercano de una lista (por distancia al cuadrado, más barato). */
export function nearest(from, list) {
  let best = null, bd = Infinity;
  for (const e of list) {
    if (e.dead) continue;
    const dx = e.x - from.x, dy = e.y - from.y;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

/**
 * Elige el objetivo válido más cercano según el tipo de ataque de la unidad:
 *  - 'buildings': solo torres (ignora tropas).
 *  - 'ground': torres + tropas terrestres (no puede golpear aéreas).
 *  - 'any' (por defecto): torres + todas las tropas.
 * @param {object} unit       atacante (usa unit.card.attacks)
 * @param {object[]} foeTowers torres enemigas vivas
 * @param {object[]} foeUnits  unidades enemigas vivas
 */
export function acquireTarget(unit, foeTowers, foeUnits) {
  const mode = unit.card.attacks || 'any';
  let units;
  if (mode === 'buildings') units = [];
  else if (mode === 'ground') units = foeUnits.filter((u) => !u.card.flying);
  else units = foeUnits;
  return nearest(unit, [...foeTowers, ...units]);
}

/**
 * Avanza la unidad hacia su objetivo. Las unidades TERRESTRES cruzan el río
 * por el puente más cercano (las voladoras van en línea recta). Muta u.x,u.y.
 */
/** Aplica daño consumiendo primero el escudo (si lo hay). */
export function takeDamage(target, dmg) {
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, dmg);
    target.shield -= absorbed;
    dmg -= absorbed;
  }
  target.hp -= dmg;
}

export function advance(u, target, dt) {
  const slowF = u.slowT > 0 ? 0.45 : 1; // ralentizado
  const speed = u.card.spd * RULES.unitSpeedScale * dt * slowF;
  let tx = target.x, ty = target.y;

  if (!u.card.flying) {
    const mid = ARENA.midY;
    const crossing = (u.y - mid) * (target.y - mid) < 0; // lados opuestos del río
    if (crossing) {
      const bx = ARENA.bridgeXs.reduce((a, b) => (Math.abs(b - u.x) < Math.abs(a - u.x) ? b : a));
      const dir = Math.sign(target.y - u.y) || 1;
      if (Math.abs(u.x - bx) > 0.015) {
        // Fase 1: alinearse con el puente, en MI orilla del río.
        tx = bx;
        ty = mid - dir * (ARENA.riverH * 0.5 + 0.01);
      } else {
        // Fase 2: cruzar al otro lado.
        tx = bx;
        ty = mid + dir * 0.13;
      }
    }
  }

  const dx = tx - u.x, dy = ty - u.y;
  const d = Math.hypot(dx, dy) || 1;
  u.x = clamp01(u.x + (dx / d) * speed);
  u.y = clamp01(u.y + (dy / d) * speed);
}

/** Separación suave para que las unidades no se solapen (estilo "boids"). */
export function separate(units, dt) {
  const R = 0.03;          // radio de separación
  const FORCE = 0.6;       // intensidad
  for (let i = 0; i < units.length; i++) {
    const a = units[i];
    if (a.dead) continue;
    for (let j = i + 1; j < units.length; j++) {
      const b = units[j];
      if (b.dead) continue;
      let dx = a.x - b.x, dy = a.y - b.y;
      let d = Math.hypot(dx, dy);
      if (d > 1e-4 && d < R) {
        const push = ((R - d) / R) * FORCE * dt;
        dx /= d; dy /= d;
        a.x = clamp01(a.x + dx * push); a.y = clamp01(a.y + dy * push);
        b.x = clamp01(b.x - dx * push); b.y = clamp01(b.y - dy * push);
      }
    }
  }
}

/** Posiciones para desplegar 'count' unidades (tropas múltiples) en círculo. */
export function deployPositions(x, y, count) {
  if (!count || count <= 1) return [{ x, y }];
  const out = [];
  const spread = 0.028;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    out.push({ x: x + Math.cos(a) * spread, y: y + Math.sin(a) * spread });
  }
  return out;
}

/** Unidad enemiga más cercana dentro del alcance de una torre, o null. */
export function towerAcquire(tower, range, enemyUnits) {
  let best = null, bd = Infinity;
  for (const u of enemyUnits) {
    if (u.dead) continue;
    const d = Math.hypot(u.x - tower.x, u.y - tower.y);
    if (d <= range && d < bd) { bd = d; best = u; }
  }
  return best;
}
