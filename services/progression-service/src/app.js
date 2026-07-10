// Construye la app Express (sin escuchar puerto) para poder testearla con
// supertest inyectando un servicio con repositorio en memoria (pg-mem).
import express from 'express';
import { createRoutes } from './web/routes.js';

export function createApp(service) {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => res.json({ ok: true, service: 'progression-service' }));
  app.use('/', createRoutes(service));

  // Manejo de errores homogéneo.
  app.use((err, _req, res, _next) => {
    // eslint-disable-next-line no-console
    console.error('progression-service error:', err.message);
    res.status(500).json({ error: 'error interno del servicio' });
  });

  return app;
}
