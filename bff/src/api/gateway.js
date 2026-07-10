// Patrón BFF / API Gateway: expone una API única al frontend y enruta/agrega
// las llamadas a los microservicios. Reenvío con `fetch` inyectable para poder
// testear sin levantar los microservicios reales.
import { Router } from 'express';

/**
 * @param {{gameBase:string, progressionBase:string, fetchImpl?:typeof fetch}} deps
 */
export function createGateway(deps) {
  const { gameBase, progressionBase } = deps;
  const fetchImpl = deps.fetchImpl || fetch;
  const r = Router();

  async function forward(base, path, { method = 'GET', query, body } = {}) {
    const url = new URL(path, base);
    if (query) for (const [k, v] of Object.entries(query)) if (v != null && v !== '') url.searchParams.set(k, String(v));
    const res = await fetchImpl(url.toString(), {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body != null ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data;
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    return { status: res.status, data };
  }

  const relay = (base, path, opts) => async (req, res, next) => {
    try {
      const out = await forward(base, path, {
        method: req.method,
        query: req.query,
        body: (req.method === 'GET' ? undefined : req.body),
        ...opts,
      });
      res.status(out.status).json(out.data);
    } catch (e) { next(e); }
  };

  // ---- cuentas -> game-service ----
  r.post('/register', relay(gameBase, '/register'));
  r.post('/login', relay(gameBase, '/login'));
  r.post('/logout', relay(gameBase, '/logout'));
  r.get('/me', relay(gameBase, '/me'));

  // ---- ranking -> game-service ----
  r.get('/leaderboard', relay(gameBase, '/leaderboard'));
  r.get('/stats', relay(gameBase, '/stats'));

  // ---- AGREGACIÓN BFF: registrar partida ----
  // Una sola llamada del frontend se reparte a game-service (persistir la
  // partida + ranking) y progression-service (otorgar oro/trofeos/cofre), y el
  // BFF combina ambas respuestas.
  r.post('/scores', async (req, res, next) => {
    try {
      const scoreRes = await forward(gameBase, '/scores', { method: 'POST', body: req.body });
      if (scoreRes.status >= 400) return res.status(scoreRes.status).json(scoreRes.data);

      const player = scoreRes.data && scoreRes.data.score ? scoreRes.data.score.player : req.body.player;
      let progress = null, reward = null;
      try {
        const award = await forward(progressionBase, '/progress/award', {
          method: 'POST',
          body: { player, result: req.body.result, crownsFor: req.body.crownsFor },
        });
        if (award.status < 400) { progress = award.data.progress; reward = award.data.reward; }
      } catch { /* la progresión no bloquea el registro de la partida */ }

      res.status(201).json({ ...scoreRes.data, progress, reward });
    } catch (e) { next(e); }
  });

  // ---- progresión -> progression-service ----
  r.get('/progress', relay(progressionBase, '/progress'));
  r.post('/progress/chest', relay(progressionBase, '/progress/chest'));
  r.post('/progress/upgrade', relay(progressionBase, '/progress/upgrade'));

  return r;
}
