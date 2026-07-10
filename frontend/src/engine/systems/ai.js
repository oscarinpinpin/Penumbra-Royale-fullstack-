// ============================================================================
//  IA enemiga. Ya no despliega solo al azar: TOMA DECISIONES tácticas según la
//  dificultad (NORMAL/DIFÍCIL):
//    1. Hechizo de control (veneno/aturdir) sobre un grupo de tropas del jugador
//       que invade su mitad.
//    2. Cañón defensivo en el carril amenazado ante un empuje.
//    3. Escudo a su propia ofensiva cuando tiene un grupo avanzando.
//    4. Si no, despliegue ofensivo de una tropa (comportamiento anterior).
//  Solo existe en modo 1 jugador; el online es PvP autoritativo sin IA.
// ============================================================================
import { CARDS, CARD_INDEX } from '../config/cards.js';
import { DIFFICULTY, ARENA } from '../config/settings.js';
import { spawnUnit } from '../core/state.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const byId = (id) => CARDS[CARD_INDEX[id]];
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/** Segundos hasta la proxima accion de la IA. */
export function aiDelay(difficulty) {
  const d = DIFFICULTY[difficulty];
  return d.aiMin + Math.random() * d.aiRand;
}

/**
 * @param {object} state
 * @param {number} dt
 * @param {{difficulty:number}} env
 */
export function updateAI(state, dt, env) {
  // Despliegue principal por cooldown.
  state.aiCD -= dt;
  if (state.aiCD <= 0) {
    aiAct(state, env);
    state.aiCD = aiDelay(env.difficulty);
  }

  // Despliegue de seguimiento (solo DIFICIL) programado en aiAct.
  if (state.aiFollowupCD > 0) {
    state.aiFollowupCD -= dt;
    if (state.aiFollowupCD <= 0) {
      state.aiFollowupCD = -1;
      deployRandom(state);
    }
  }
}

function aiAct(state, env) {
  const profile = DIFFICULTY[env.difficulty];

  // Intenta una jugada táctica; si ninguna aplica, despliega ofensivamente.
  if (tacticalPlay(state, profile)) {
    if (profile.doubleDeploy && state.aiElixir >= 3 && state.aiFollowupCD < 0) state.aiFollowupCD = 0.6;
    return;
  }
  if (!deployRandom(state)) return;
  if (profile.doubleDeploy && state.aiElixir >= 3 && state.aiFollowupCD < 0) state.aiFollowupCD = 0.6;
}

/**
 * Decide y ejecuta la mejor jugada táctica disponible. Devuelve true si actuó.
 * Exportada para tests (con perfil explícito).
 */
export function tacticalPlay(state, profile) {
  // Tropas del jugador que ya invaden la mitad de la IA (y<0.55, arriba).
  const invaders = state.units.filter((u) => u.owner === 'p' && !u.dead && u.y < 0.55);

  // 1. HECHIZO DE CONTROL sobre el grupo invasor más numeroso.
  if (profile.useSpells && invaders.length >= profile.clusterMin) {
    const cl = largestCluster(invaders, 0.14);
    if (cl && cl.count >= profile.clusterMin) {
      const poison = byId('poison'), stun = byId('stun');
      // Veneno si el grupo es grande/persistente; si no, aturdir (más barato).
      if (cl.count >= 3 && state.aiElixir >= poison.cost) { castPoison(state, cl.x, cl.y, poison); state.aiElixir -= poison.cost; return true; }
      if (state.aiElixir >= stun.cost) { castStun(state, cl.x, cl.y, stun); state.aiElixir -= stun.cost; return true; }
    }
  }

  // 2. CAÑÓN DEFENSIVO si hay empuje y no tiene ya un edificio en pie.
  if (profile.useBuildings && invaders.length >= 2) {
    const cannon = byId('cannon');
    const hasBuilding = state.units.some((u) => u.owner === 'e' && !u.dead && u.card.building);
    if (!hasBuilding && state.aiElixir >= cannon.cost) {
      const lane = threatLane(state);
      spawnUnit(state, cannon, clamp01(lane + (Math.random() - 0.5) * 0.05), 0.34, 'e');
      state.aiElixir -= cannon.cost;
      return true;
    }
  }

  // 3. ESCUDO a su propia ofensiva (grupo propio ya avanzado hacia el jugador).
  if (profile.useSpells) {
    const push = state.units.filter((u) => u.owner === 'e' && !u.dead && u.y > 0.45 && !u.card.isSpell && !u.card.building);
    if (push.length >= 2) {
      const shield = byId('shield');
      if (state.aiElixir >= shield.cost) {
        const cl = largestCluster(push, 0.16) || { x: push[0].x, y: push[0].y };
        castShield(state, cl.x, cl.y, shield);
        state.aiElixir -= shield.cost;
        return true;
      }
    }
  }

  return false;
}

/** Despliega una tropa (no edificio/hechizo) aleatoria pagable en un carril. */
function deployRandom(state) {
  const pool = CARDS.filter((c) => !c.isSpell && !c.building && !c.trap && state.aiElixir >= c.cost);
  if (!pool.length) return false;

  const card = pool[Math.floor(Math.random() * pool.length)];
  state.aiElixir -= card.cost;

  const lane = chooseLane(state);
  const x = clamp01(lane + (Math.random() - 0.5) * 0.12);
  const y = 0.06 + Math.random() * 0.3;
  spawnUnit(state, card, x, y, 'e');
  return true;
}

/** Grupo (cluster) más numeroso: unidad con más vecinos dentro de 'radius'. */
export function largestCluster(units, radius) {
  if (!units.length) return null;
  const r2 = radius * radius;
  let best = null;
  for (const u of units) {
    const members = units.filter((o) => dist2(u, o) <= r2);
    if (!best || members.length > best.count) {
      const cx = members.reduce((s, m) => s + m.x, 0) / members.length;
      const cy = members.reduce((s, m) => s + m.y, 0) / members.length;
      best = { count: members.length, x: cx, y: cy };
    }
  }
  return best;
}

/** Carril con más tropas del jugador cerca (para defender). */
function threatLane(state) {
  const lanes = ARENA.bridgeXs;
  const p = lanes.map((lx) => state.units.filter((u) => u.owner === 'p' && !u.dead && Math.abs(u.x - lx) < 0.25).length);
  return p[0] >= p[1] ? lanes[0] : lanes[1];
}

/** Elige el carril a usar para atacar: el menos defendido, si no al azar. */
function chooseLane(state) {
  const lanes = ARENA.bridgeXs;
  const pressure = lanes.map(
    (lx) => state.units.filter((u) => u.owner === 'p' && !u.dead && Math.abs(u.x - lx) < 0.25).length,
  );
  if (pressure[0] !== pressure[1]) return pressure[0] > pressure[1] ? lanes[0] : lanes[1];
  return lanes[Math.floor(Math.random() * lanes.length)];
}

// --- Aplicación de hechizos de la IA (misma semántica que combat.js) ---
function castPoison(state, x, y, card) {
  state.hazards.push({ x, y, radius: card.range, dps: card.dps, life: card.duration, maxLife: card.duration, owner: 'e' });
}
function castStun(state, x, y, card) {
  for (const u of state.units) {
    if (!u.dead && u.owner === 'p' && dist2(u, { x, y }) <= card.range * card.range) u.stunT = Math.max(u.stunT || 0, card.duration);
  }
}
function castShield(state, x, y, card) {
  for (const u of state.units) {
    if (!u.dead && u.owner === 'e' && dist2(u, { x, y }) <= card.range * card.range) u.shield = (u.shield || 0) + card.amount;
  }
}
