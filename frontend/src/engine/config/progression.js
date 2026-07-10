// ============================================================================
//  Progresión compartida cliente/servidor (funciones PURAS, sin BD ni DOM):
//   - Niveles de carta (guardados) + coste de mejora (cartas + oro).
//   - Definición de cofres y su botín (oro + cartas).
//   - Trofeos por resultado y liga según trofeos.
//  El servidor es la autoridad (persiste y calcula); el cliente reusa esto solo
//  para previsualizar costes/estadísticas.
// ============================================================================

/** Cartas necesarias para subir DEL nivel indicado (1-based) al siguiente. */
export const STEP_REQ = [0, 2, 4, 10, 20, 40, 80];
export const MAX_LEVEL = STEP_REQ.length; // 7
/** Oro para subir DEL nivel indicado al siguiente. */
export const UPGRADE_GOLD = [0, 20, 50, 120, 280, 650, 1500];

/** Multiplicador de HP/daño por nivel: +10% por nivel sobre el 1. */
export function levelMultiplier(level) {
  return 1 + (Math.max(1, level) - 1) * 0.1;
}

/** Cartas que faltan para poder mejorar (0 si ya llega o está al máximo). */
export function cardsToNext(level, count) {
  if (level >= MAX_LEVEL) return 0;
  return Math.max(0, STEP_REQ[level] - count);
}

/** ¿Se puede mejorar ya (nivel < máx, cartas y oro suficientes)? */
export function canUpgrade(level, count, gold) {
  return level < MAX_LEVEL && count >= STEP_REQ[level] && gold >= UPGRADE_GOLD[level];
}

// ---- Cofres ----
/** Cada cofre define su botín: rango de oro y de cartas totales que suelta. */
export const CHESTS = {
  wood:   { name: 'Cofre de Madera', icon: '📦', gold: [20, 40],   cards: [3, 6],   color: '#9a6a3a' },
  silver: { name: 'Cofre de Plata',  icon: '🎁', gold: [50, 90],   cards: [8, 14],  color: '#c0c0d0' },
  gold:   { name: 'Cofre de Oro',    icon: '🏆', gold: [120, 200], cards: [18, 30], color: '#e0b040' },
};
export const CHEST_ORDER = ['wood', 'silver', 'gold'];
export const CHEST_CAP = 4; // máximo de cofres en cola

/** Cofre que otorga un resultado (victoria contundente = mejor). */
export function chestForResult(result, crownsFor = 0) {
  if (result === 'win') return crownsFor >= 3 ? 'gold' : 'silver';
  return 'wood'; // empate o derrota: cofre de consuelo
}

// ---- Trofeos y ligas ----
export function trophyDelta(result) {
  return result === 'win' ? 30 : result === 'draw' ? 5 : -20;
}

/** Oro base por partida (además del cofre). */
export function goldForResult(result) {
  return result === 'win' ? 25 : result === 'draw' ? 12 : 6;
}

/** Ligas por umbral de trofeos (de mayor a menor). */
export const LEAGUES = [
  { min: 4000, name: 'Pesadilla',  icon: '👑', color: '#e050e0' },
  { min: 3000, name: 'Espectral',  icon: '💀', color: '#c04040' },
  { min: 2000, name: 'Sombría',    icon: '🌑', color: '#7050c0' },
  { min: 1200, name: 'Penumbra',   icon: '🌘', color: '#4080c0' },
  { min: 600,  name: 'Crepúsculo', icon: '🌆', color: '#c08040' },
  { min: 200,  name: 'Vela',       icon: '🕯', color: '#c0a040' },
  { min: 0,    name: 'Umbral',     icon: '🚪', color: '#808088' },
];

export function leagueOf(trophies) {
  const t = Math.max(0, trophies | 0);
  return LEAGUES.find((l) => t >= l.min) || LEAGUES[LEAGUES.length - 1];
}
