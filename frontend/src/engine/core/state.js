// ============================================================================
//  Estado del juego. Una unica fuente de verdad por partida.
//  createState() devuelve un objeto nuevo => reiniciar = crear otro estado.
// ============================================================================
import { RULES, SANITY, TOWER } from '../config/settings.js';
import { DEFAULT_DECK } from '../config/cards.js';

/**
 * @typedef {Object} Tower
 * @property {string} id
 * @property {number} x  fraccion de ancho 0..1
 * @property {number} y  fraccion de alto de arena 0..1
 * @property {number} hp
 * @property {number} max
 * @property {'crown'|'king'} type
 * @property {boolean} dead
 */

/**
 * @typedef {Object} Unit
 * @property {number} id
 * @property {import('../config/cards.js').Card} card
 * @property {number} x
 * @property {number} y
 * @property {number} hp
 * @property {number} maxHp
 * @property {'p'|'e'} owner   'p' jugador, 'e' enemigo
 * @property {boolean} dead
 * @property {number} atkCD    cooldown de ataque restante
 */

/** Crea el estado inicial de una partida con el mazo dado (8 índices de carta). */
export function createState(deck = DEFAULT_DECK) {
  return {
    // --- economia / tiempo ---
    elixir: RULES.elixirStart,
    aiElixir: RULES.elixirStart,
    sanity: SANITY.max,
    time: RULES.matchDuration,
    phase: /** @type {'playing'|'end'} */ ('playing'),

    // --- mano / mazo ---
    selCard: -1,
    deck: deck.slice(),
    hand: deck.slice(0, 4),
    di: 4, // indice del proximo robo

    // --- unidades ---
    /** @type {Unit[]} */ units: [],
    uid: 0,

    // --- IA / horror ---
    aiCD: 0,
    aiFollowupCD: -1, // segundos hasta un 2o despliegue de IA (-1 = inactivo)
    scareCD: 0,

    // --- torres ---
    /** @type {Tower[]} */ ptowers: [
      crownTower('p1', 0.28, 0.74), crownTower('p2', 0.72, 0.74), kingTower('pk', 0.5, 0.89),
    ],
    /** @type {Tower[]} */ etowers: [
      crownTower('e1', 0.28, 0.26), crownTower('e2', 0.72, 0.26), kingTower('ek', 0.5, 0.11),
    ],

    crownsP: 0,
    crownsE: 0,

    // --- efectos ---
    /** @type {{x:number,y:number,vx:number,vy:number,life:number,maxLife:number,color:string,r:number}[]} */
    particles: [],
    /** @type {{x:number,y:number,tx:number,ty:number,t:number,dur:number,color:string}[]} */
    projectiles: [],
    /** @type {{x:number,y:number,vy:number,life:number,maxLife:number,text:string,color:string,size:number}[]} */
    floaters: [],
    /** @type {{x:number,y:number,radius:number,dps:number,life:number,maxLife:number,owner:string}[]} */
    hazards: [], // zonas de veneno
    shake: 0, // magnitud de sacudida de cámara (decae en el bucle)
    aim: null, // {x,y} en coords de arena: dónde apunta el jugador al desplegar
    msg: null,
    msgT: 0,
  };
}

/** Número de daño flotante (coordenadas de pantalla en px). */
export function spawnFloater(state, x, y, text, color, size = 10) {
  state.floaters.push({ x, y, vy: -34, life: 0.7, maxLife: 0.7, text, color, size });
}

/** Emite un proyectil visual (coordenadas de pantalla en px) de un ataque a distancia. */
export function spawnProjectile(state, x1, y1, x2, y2, color) {
  state.projectiles.push({ x: x1, y: y1, tx: x2, ty: y2, t: 0, dur: 0.15, color });
}

/** Fábrica de torre corona. */
export function crownTower(id, x, y) {
  return { id, x, y, hp: TOWER.crown.hp, max: TOWER.crown.hp, type: 'crown', dead: false, atkCD: 0 };
}
/** Fábrica de torre del rey (empieza dormida). */
export function kingTower(id, x, y) {
  return { id, x, y, hp: TOWER.king.hp, max: TOWER.king.hp, type: 'king', dead: false, atkCD: 0, active: false };
}

/** Distancia euclidea entre dos puntos con {x,y}. */
export function dist(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Emite un puñado de particulas de impacto en coordenadas de pantalla (px). */
export function spawnParticles(state, x, y, color) {
  for (let i = 0; i < 6; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 120,
      vy: -(40 + Math.random() * 80),
      life: 0.5 + Math.random() * 0.3,
      maxLife: 0.8,
      color,
      r: 2 + Math.random() * 3,
    });
  }
}

/**
 * Crea y registra una unidad. 'mult' escala HP/daño por nivel de carta (solo
 * modo solo; en 1 es idéntico al base). El daño se aplica vía unit.dmgMult.
 */
export function spawnUnit(state, card, x, y, owner, mult = 1) {
  state.units.push({
    id: state.uid++,
    card,
    x, y,
    hp: card.hp * mult,
    maxHp: card.hp * mult,
    owner,
    dead: false,
    atkCD: 0,
    dmgMult: mult,
  });
}
