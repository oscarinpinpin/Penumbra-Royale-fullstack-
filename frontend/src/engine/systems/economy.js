// ============================================================================
//  Sistema de economia: regeneracion de elixir para jugador e IA.
// ============================================================================
import { RULES } from '../config/settings.js';

/** Tasa de regeneracion (elixir/seg) segun el tiempo restante. */
export function elixirRegenRate(timeLeft) {
  if (timeLeft < RULES.tripleElixirAt) return RULES.elixirRegen.triple;
  if (timeLeft < RULES.doubleElixirAt) return RULES.elixirRegen.double;
  return RULES.elixirRegen.single;
}

/** Regenera elixir de ambos bandos. Devuelve la tasa actual (para metricas). */
export function updateEconomy(state, dt) {
  const rate = elixirRegenRate(state.time);
  state.elixir = Math.min(RULES.elixirMax, state.elixir + rate * dt);
  state.aiElixir = Math.min(RULES.elixirMax, state.aiElixir + rate * dt);
  return rate;
}
