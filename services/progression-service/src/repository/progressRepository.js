// Patrón Repository: acceso a datos de progresión sobre PostgreSQL (esquema
// progression). Recibe el pool por inyección de dependencias para poder testear
// con pg-mem (Postgres en memoria) sin una BD real.

export function createProgressRepository(pool) {
  return {
    async get(player) {
      const r = await pool.query(
        'SELECT player, gold, trophies, season, cards, chests FROM progression.progress WHERE player = $1',
        [player],
      );
      return r.rows[0] || null;
    },

    async upsert(p) {
      await pool.query(
        `INSERT INTO progression.progress (player, gold, trophies, season, cards, chests, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW())
         ON CONFLICT (player) DO UPDATE SET
           gold = EXCLUDED.gold, trophies = EXCLUDED.trophies, season = EXCLUDED.season,
           cards = EXCLUDED.cards, chests = EXCLUDED.chests, updated_at = NOW()`,
        [p.player, p.gold, p.trophies, p.season, JSON.stringify(p.cards), JSON.stringify(p.chests)],
      );
    },

    async topTrophies(limit = 20) {
      const r = await pool.query(
        'SELECT player, trophies, season FROM progression.progress ORDER BY trophies DESC LIMIT $1',
        [limit],
      );
      return r.rows;
    },
  };
}

/** jsonb puede volver como objeto (driver real) o como texto (según adaptador). */
export function parseJson(value, fallback) {
  if (value == null) return fallback;
  if (typeof value === 'string') { try { return JSON.parse(value); } catch { return fallback; } }
  return value;
}
