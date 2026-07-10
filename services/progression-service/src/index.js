// Arranque del microservicio de progresión: crea el pool de PostgreSQL, cablea
// repositorio -> servicio -> app y escucha. El esquema lo crea db/init.sql.
import pg from 'pg';
import { createApp } from './app.js';
import { createProgressRepository } from './repository/progressRepository.js';
import { createChestFactory } from './service/chestFactory.js';
import { createProgressionService } from './service/progressionService.js';

const PORT = Number(process.env.PORT) || 8082;

const pool = new pg.Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'penumbra',
  user: process.env.DB_USER || 'penumbra',
  password: process.env.DB_PASSWORD || 'penumbra',
});

const repo = createProgressRepository(pool);
const service = createProgressionService(repo, createChestFactory());
const app = createApp(service);

app.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`progression-service escuchando en :${PORT}`);
});
