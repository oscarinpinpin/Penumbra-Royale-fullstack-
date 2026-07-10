// App Express del BFF (sin escuchar puerto, testeable). Sirve el SPA de React y
// expone /api/* enrutado/agregado hacia los microservicios.
import express from 'express';
import path from 'node:path';
import { createGateway } from './api/gateway.js';

export function createApp(deps) {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => res.json({ ok: true, service: 'bff' }));

  // Gateway hacia los microservicios.
  app.use('/api', createGateway(deps));

  // Lista de salas del WebSocket en memoria (si el realtime está adjunto).
  app.get('/api/rooms', (_req, res) => {
    res.json(deps.realtime ? deps.realtime.listRooms() : { rooms: [], playing: [] });
  });

  // SPA de React (build estático) con fallback a index.html para el enrutado.
  if (deps.staticDir) {
    app.use(express.static(deps.staticDir));
    app.get('*', (_req, res) => res.sendFile(path.join(deps.staticDir, 'index.html')));
  }

  app.use((err, _req, res, _next) => {
    // eslint-disable-next-line no-console
    console.error('bff error:', err.message);
    res.status(502).json({ error: 'error de pasarela (BFF)' });
  });

  return app;
}
