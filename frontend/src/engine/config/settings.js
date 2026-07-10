// ============================================================================
//  Constantes de balance y reglas. Centralizadas para poder afinar el juego
//  sin tocar la logica (antes estaban dispersas como "numeros magicos").
//  Ajusta estos valores y observa el efecto en el panel de metricas (tecla M).
// ============================================================================

/** Geometria de la arena (fracciones del campo jugable, salvo margenes en px). */
export const ARENA = {
  topMargin: 50,        // px desde el borde superior del canvas hasta el campo
  bottomMargin: 130,    // px reservados abajo para el HUD
  riverY: 0.465,        // posicion del rio (fraccion de la altura de arena)
  riverH: 0.07,
  midY: 0.5,            // linea central
  bridgeXs: [0.28, 0.72],
  bridgeW: 0.14,
};

/**
 * Torres. Ahora DEFIENDEN: disparan a la unidad enemiga más cercana en rango.
 * El rey está dormido y solo despierta si recibe daño o cae una torre corona
 * de su lado (como en el referente). Ajusta el balance defensivo aquí.
 */
export const TOWER = {
  crown: { hp: 300, range: 0.17, dmg: 35, atkSpd: 0.8 },
  king:  { hp: 600, range: 0.19, dmg: 45, atkSpd: 0.9 },
};

/** Reglas economicas y de tiempo de la partida. */
export const RULES = {
  matchDuration: 180,        // duracion en segundos (3:00)
  elixirMax: 10,
  elixirStart: 5,
  // Regeneracion de elixir en unidades/segundo segun la fase:
  elixirRegen: {
    single: 1 / 2.8,         // > tripleElixirAt y > doubleElixirAt
    double: 1 / 1.4,         // tiempo restante < doubleElixirAt
    triple: 1 / 0.9,         // tiempo restante < tripleElixirAt
  },
  doubleElixirAt: 120,       // s restantes para activar doble elixir
  tripleElixirAt: 60,        // s restantes para activar triple elixir
  unitSpeedScale: 0.065,     // convierte card.spd a fraccion de arena/seg
  deployZoneY: 0.5,          // solo puedes desplegar con y > este valor (tu mitad)
};

/** Mecanica de cordura / horror. */
export const SANITY = {
  max: 100,
  pressureDrainPerEnemy: 0.6,  // /seg por unidad enemiga en tu mitad inferior
  regenPerSec: 2,              // recuperacion pasiva
  killBonus: 8,                // ganas cordura cuando matas cualquier enemigo
  scarePenalty: 18,            // pierdes cordura en un "susto"
  scareCooldown: 35,           // s minimos entre sustos
  pressureRow: 0.5,            // unidades enemigas con y > esto generan presion
};

/**
 * Perfiles de dificultad de la IA.
 *  aiMin + random*aiRand = segundos entre acciones de la IA.
 *  doubleDeploy: si la IA puede encadenar un segundo despliegue.
 *  useSpells:    si lanza hechizos de control (veneno/aturdir) y escudo.
 *  useBuildings: si coloca cañón defensivo ante un empuje.
 *  clusterMin:   nº de tropas del jugador juntas para gatillar un hechizo de control.
 */
export const DIFFICULTY = [
  { id: 0, name: 'FÁCIL',   aiMin: 4.0, aiRand: 4, doubleDeploy: false, useSpells: false, useBuildings: false, clusterMin: 99 },
  { id: 1, name: 'NORMAL',  aiMin: 2.5, aiRand: 3, doubleDeploy: false, useSpells: true,  useBuildings: true,  clusterMin: 3  },
  { id: 2, name: 'DIFÍCIL', aiMin: 1.2, aiRand: 2, doubleDeploy: true,  useSpells: true,  useBuildings: true,  clusterMin: 2  },
];
