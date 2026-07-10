// ============================================================================
//  Definicion de cartas (datos puros, sin logica).
//  Las posiciones/estados estan en coordenadas normalizadas de ARENA:
//    x: 0 (izquierda) .. 1 (derecha)
//    y: 0 (borde enemigo, arriba) .. 1 (tu borde, abajo)
// ============================================================================

/**
 * @typedef {Object} Card
 * @property {string}  id       identificador unico
 * @property {string}  name     nombre visible
 * @property {string}  icon     emoji
 * @property {number}  cost     coste de elixir
 * @property {number}  hp       puntos de vida
 * @property {number}  dmg      dano por ataque
 * @property {number}  spd      velocidad (se escala por RULES.unitSpeedScale)
 * @property {number}  range    alcance de ataque (fraccion de arena)
 * @property {number}  atkSpd   segundos entre ataques (menor = mas rapido)
 * @property {boolean} flying   si vuela (las unidades 'ground' no pueden golpearla)
 * @property {boolean} isSpell  si es hechizo (dano de area instantaneo)
 * @property {'any'|'ground'|'buildings'} attacks  a que puede atacar:
 *           'any' = tropas (tierra+aire) y torres; 'ground' = tierra + torres
 *           (no aire); 'buildings' = solo torres (ignora tropas, tipo Gólem).
 * @property {number}  [count]   nº de unidades que despliega la carta (tropas múltiples).
 * @property {{card:string, interval:number, count:number}} [spawns]  invocación:
 *           genera 'count' unidades de 'card' cada 'interval' segundos.
 * @property {number}  [heal]    si es hechizo de curación, PS que restaura a los aliados.
 * @property {boolean} [building] estructura fija (no se mueve) que ataca en rango.
 * @property {number}  [lifetime] segundos de vida del edificio antes de derrumbarse.
 * @property {{radius:number,dmg:number}} [trap] trampa que detona al acercarse un enemigo.
 * @property {'stun'|'slow'|'poison'|'shield'} [effect] efecto del hechizo de habilidad.
 * @property {number}  [duration] duración del efecto (aturdir/ralentizar/veneno).
 * @property {number}  [amount]  cantidad (escudo).
 * @property {number}  [dps]     daño por segundo (veneno).
 * @property {string}  color    color de las particulas de impacto
 */

/** @type {Card[]} */
export const CARDS = [
  { id: 'zombie',  name: 'Zombie',     icon: '🧟', cost: 2, hp: 180, dmg: 25,  spd: 0.55, range: 0.06,  atkSpd: 1.2, flying: false, isSpell: false, attacks: 'ground',    color: '#30884a' },
  { id: 'bat',     name: 'Murciélago', icon: '🦇', cost: 2, hp: 55,  dmg: 18,  spd: 1.3,  range: 0.07,  atkSpd: 0.8, flying: true,  isSpell: false, attacks: 'any',       color: '#7050a0' },
  { id: 'golem',   name: 'Gólem',      icon: '🗿', cost: 5, hp: 600, dmg: 70,  spd: 0.3,  range: 0.065, atkSpd: 2.2, flying: false, isSpell: false, attacks: 'buildings', color: '#805828' },
  { id: 'witch',   name: 'Bruja',      icon: '🧙', cost: 4, hp: 90,  dmg: 45,  spd: 0.55, range: 0.2,   atkSpd: 1.6, flying: false, isSpell: false, attacks: 'any',       color: '#9030b0' },
  { id: 'rats',    name: 'Ratas',      icon: '🐀', cost: 1, hp: 35,  dmg: 8,   spd: 1.0,  range: 0.055, atkSpd: 0.7, flying: false, isSpell: false, attacks: 'ground',    color: '#607020' },
  { id: 'specter', name: 'Espectro',   icon: '👻', cost: 3, hp: 110, dmg: 55,  spd: 0.85, range: 0.18,  atkSpd: 1.8, flying: true,  isSpell: false, attacks: 'any',       color: '#305090' },
  { id: 'vampire', name: 'Vampiro',    icon: '🧛', cost: 4, hp: 220, dmg: 75,  spd: 0.75, range: 0.065, atkSpd: 1.4, flying: false, isSpell: false, attacks: 'ground',    color: '#902020' },
  { id: 'skull',   name: 'Explosión',  icon: '💣', cost: 3, hp: 1,   dmg: 220, spd: 0,    range: 0.18,  atkSpd: 0,   flying: false, isSpell: true,  attacks: 'any',       color: '#806020' },
  // --- Cartas con habilidades ---
  { id: 'skeletons', name: 'Esqueletos', icon: '💀', cost: 1, hp: 30,  dmg: 18, spd: 1.0,  range: 0.05,  atkSpd: 0.8, flying: false, isSpell: false, attacks: 'ground', count: 4, color: '#d0d0d0' },
  { id: 'necro',     name: 'Nigromante', icon: '🎃', cost: 4, hp: 150, dmg: 30, spd: 0.5,  range: 0.16,  atkSpd: 1.5, flying: false, isSpell: false, attacks: 'any', spawns: { card: 'skeletons', interval: 3.5, count: 2 }, color: '#7040a0' },
  { id: 'heal',      name: 'Sanación',   icon: '✨', cost: 2, hp: 1,   dmg: 0,  spd: 0,    range: 0.2,   atkSpd: 0,   flying: false, isSpell: true,  attacks: 'any', heal: 120, color: '#40d080' },
  // --- Edificios / trampas ---
  { id: 'cannon', name: 'Cañón',   icon: '🔫', cost: 3, hp: 200, dmg: 42, spd: 0, range: 0.19, atkSpd: 0.7, flying: false, isSpell: false, attacks: 'ground', building: true, lifetime: 14, color: '#6a6a72' },
  { id: 'bomb',   name: 'Trampa',  icon: '🧨', cost: 3, hp: 1,   dmg: 0,  spd: 0, range: 0,    atkSpd: 0,   flying: false, isSpell: false, attacks: 'ground', trap: { radius: 0.13, dmg: 210 }, color: '#b0502a' },
  // --- Hechizos de habilidad ---
  { id: 'stun',   name: 'Aturdir',    icon: '💫', cost: 2, hp: 1, dmg: 0, spd: 0, range: 0.18, atkSpd: 0, flying: false, isSpell: true, attacks: 'any', effect: 'stun',   duration: 2.2, color: '#e0d040' },
  { id: 'slow',   name: 'Ralentizar', icon: '🕸', cost: 2, hp: 1, dmg: 0, spd: 0, range: 0.2,  atkSpd: 0, flying: false, isSpell: true, attacks: 'any', effect: 'slow',   duration: 4,   color: '#40c0c8' },
  { id: 'poison', name: 'Veneno',     icon: '☠', cost: 3, hp: 1, dmg: 0, spd: 0, range: 0.16, atkSpd: 0, flying: false, isSpell: true, attacks: 'any', effect: 'poison', duration: 5, dps: 45, color: '#60b030' },
  { id: 'shield', name: 'Escudo',     icon: '🛡', cost: 2, hp: 1, dmg: 0, spd: 0, range: 0.18, atkSpd: 0, flying: false, isSpell: true, attacks: 'any', effect: 'shield', amount: 160, color: '#80a0e0' },
];

// Rareza por carta (marco de color en la mano/mazo).
const RARITY = {
  rats: 'common', skeletons: 'common', zombie: 'common', bat: 'common',
  specter: 'rare', witch: 'rare', heal: 'rare', cannon: 'rare', stun: 'rare', slow: 'rare', shield: 'rare',
  vampire: 'epic', necro: 'epic', skull: 'epic', bomb: 'epic', poison: 'epic',
  golem: 'legendary',
};
for (const c of CARDS) c.rarity = RARITY[c.id] || 'common';

/** Indice rapido id -> posicion en CARDS. */
export const CARD_INDEX = Object.fromEntries(CARDS.map((c, i) => [c.id, i]));

/** Tamaño del mazo y mazo por defecto (exhibe edificio, trampa, aturdir y veneno). */
export const DECK_SIZE = 8;
// zombie, bruja, espectro, vampiro, cañón(edificio), trampa, aturdir, veneno
export const DEFAULT_DECK = [0, 3, 5, 6, 11, 12, 13, 15];

/**
 * Valida un mazo: exactamente DECK_SIZE índices de carta distintos y válidos.
 * Si no cumple, devuelve el mazo por defecto. Usado en cliente y servidor.
 */
export function sanitizeDeck(deck) {
  if (!Array.isArray(deck)) return DEFAULT_DECK.slice();
  const seen = new Set();
  const out = [];
  for (const raw of deck) {
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 0 && n < CARDS.length && !seen.has(n)) { seen.add(n); out.push(n); }
  }
  return out.length === DECK_SIZE ? out : DEFAULT_DECK.slice();
}
