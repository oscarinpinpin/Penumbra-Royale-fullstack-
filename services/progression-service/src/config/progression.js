// Reglas puras de progresión (compartidas conceptualmente con el cliente; cada
// microservicio mantiene su propia copia para no acoplarse — database/config per service).

export const STEP_REQ = [0, 2, 4, 10, 20, 40, 80];
export const MAX_LEVEL = STEP_REQ.length; // 7
export const UPGRADE_GOLD = [0, 20, 50, 120, 280, 650, 1500];

export function levelMultiplier(level) {
  return 1 + (Math.max(1, level) - 1) * 0.1;
}
export function canUpgrade(level, count, gold) {
  return level < MAX_LEVEL && count >= STEP_REQ[level] && gold >= UPGRADE_GOLD[level];
}

export const CHESTS = {
  wood:   { name: 'Cofre de Madera', icon: '📦', gold: [20, 40],   cards: [3, 6] },
  silver: { name: 'Cofre de Plata',  icon: '🎁', gold: [50, 90],   cards: [8, 14] },
  gold:   { name: 'Cofre de Oro',    icon: '🏆', gold: [120, 200], cards: [18, 30] },
};
export const CHEST_CAP = 4;

export function chestForResult(result, crownsFor = 0) {
  if (result === 'win') return crownsFor >= 3 ? 'gold' : 'silver';
  return 'wood';
}
export function trophyDelta(result) {
  return result === 'win' ? 30 : result === 'draw' ? 5 : -20;
}
export function goldForResult(result) {
  return result === 'win' ? 25 : result === 'draw' ? 12 : 6;
}

export const LEAGUES = [
  { min: 4000, name: 'Pesadilla',  icon: '👑' },
  { min: 3000, name: 'Espectral',  icon: '💀' },
  { min: 2000, name: 'Sombría',    icon: '🌑' },
  { min: 1200, name: 'Penumbra',   icon: '🌘' },
  { min: 600,  name: 'Crepúsculo', icon: '🌆' },
  { min: 200,  name: 'Vela',       icon: '🕯' },
  { min: 0,    name: 'Umbral',     icon: '🚪' },
];
export function leagueOf(trophies) {
  const t = Math.max(0, trophies | 0);
  return LEAGUES.find((l) => t >= l.min) || LEAGUES[LEAGUES.length - 1];
}
