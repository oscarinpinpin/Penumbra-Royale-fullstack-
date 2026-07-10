// Arranque del BFF: crea la app (gateway + SPA) y escucha. En Docker sirve el
// build de React desde STATIC_DIR y agrega los microservicios por sus URLs de red.
import { createApp } from './app.js';
import { loadConfig } from './config.js';

const cfg = loadConfig();
const app = createApp({
  gameBase: cfg.gameBase,
  progressionBase: cfg.progressionBase,
  staticDir: cfg.staticDir,
});

app.listen(cfg.port, () => {
  // eslint-disable-next-line no-console
  console.log(`BFF escuchando en :${cfg.port}  (game=${cfg.gameBase}, progression=${cfg.progressionBase})`);
});
