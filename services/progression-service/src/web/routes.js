// Capa web (controllers): rutas REST de progresión. Traduce HTTP <-> servicio.
import { Router } from 'express';

const cleanPlayer = (v) => {
  const p = String(v ?? '').trim().slice(0, 20);
  return p || null;
};

export function createRoutes(service) {
  const r = Router();

  // Perfil de progresión (oro, trofeos, liga, cofres, colección).
  r.get('/progress', async (req, res, next) => {
    try {
      const player = cleanPlayer(req.query.player);
      if (!player) return res.status(400).json({ error: 'jugador requerido' });
      res.json({ progress: await service.getProgress(player) });
    } catch (e) { next(e); }
  });

  // Otorga recompensas por una partida (lo invoca el BFF al terminar).
  r.post('/progress/award', async (req, res, next) => {
    try {
      const player = cleanPlayer(req.body.player);
      if (!player) return res.status(400).json({ error: 'jugador requerido' });
      const { result, crownsFor } = req.body;
      const out = await service.awardMatch(player, { result, crownsFor: Number(crownsFor) || 0 });
      res.json(out);
    } catch (e) { next(e); }
  });

  // Abre un cofre por índice.
  r.post('/progress/chest', async (req, res, next) => {
    try {
      const player = cleanPlayer(req.body.player);
      if (!player) return res.status(400).json({ error: 'jugador requerido' });
      const out = await service.openChest(player, req.body.index);
      if (!out) return res.status(400).json({ error: 'cofre inválido' });
      res.json(out);
    } catch (e) { next(e); }
  });

  // Mejora una carta (consume cartas + oro).
  r.post('/progress/upgrade', async (req, res, next) => {
    try {
      const player = cleanPlayer(req.body.player);
      if (!player) return res.status(400).json({ error: 'jugador requerido' });
      const out = await service.upgradeCard(player, String(req.body.card || ''));
      if (!out) return res.status(400).json({ error: 'no se puede mejorar' });
      res.json(out);
    } catch (e) { next(e); }
  });

  return r;
}
