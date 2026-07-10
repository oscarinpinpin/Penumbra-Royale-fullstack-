// ============================================================================
//  Sistema de cordura (la mecanica "horror" del juego).
//  - La presion de unidades enemigas en tu mitad drena cordura.
//  - Hay una regeneracion pasiva.
//  - Los "sustos" (triggerScare) restan de golpe y disparan efectos visuales.
// ============================================================================
import { SANITY } from '../config/settings.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Drena/regenera cordura cada frame. */
export function updateSanity(state, dt) {
  const pressure = state.units.filter(
    (u) => !u.dead && u.owner === 'e' && u.y > SANITY.pressureRow,
  ).length;

  let s = state.sanity;
  s -= pressure * SANITY.pressureDrainPerEnemy * dt; // presion enemiga
  s += SANITY.regenPerSec * dt;                      // recuperacion pasiva
  state.sanity = clamp(s, 0, SANITY.max);
}

/** Suma cordura (p.ej. al matar un enemigo). */
export function gainSanity(state, amount) {
  state.sanity = clamp(state.sanity + amount, 0, SANITY.max);
}

/**
 * Dispara un "susto". Respeta el cooldown.
 * @param {boolean} affectsPlayer si true, el jugador pierde cordura y ve el efecto.
 * @param {{flashScare:Function, spawnGhost:Function}} fx puente de efectos visuales.
 */
export function triggerScare(state, affectsPlayer, fx) {
  if (state.scareCD > 0) return;
  state.scareCD = SANITY.scareCooldown;
  if (affectsPlayer) {
    state.sanity = clamp(state.sanity - SANITY.scarePenalty, 0, SANITY.max);
    fx.flashScare();
    fx.spawnGhost();
  }
}

/** Reduce el cooldown de susto. */
export function tickScareCooldown(state, dt) {
  state.scareCD = Math.max(0, state.scareCD - dt);
}
