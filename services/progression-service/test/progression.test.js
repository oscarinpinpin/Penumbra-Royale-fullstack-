import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { newDb } from 'pg-mem';

import { createApp } from '../src/app.js';
import { createProgressRepository } from '../src/repository/progressRepository.js';
import { createProgressionService } from '../src/service/progressionService.js';
import { createChestFactory } from '../src/service/chestFactory.js';
import { leagueOf, canUpgrade } from '../src/config/progression.js';

/** App con Postgres en memoria (pg-mem) y RNG determinista para cofres. */
function buildApp() {
  const db = newDb();
  db.public.none(`
    CREATE SCHEMA progression;
    CREATE TABLE progression.progress (
      player     TEXT PRIMARY KEY,
      gold       INT NOT NULL DEFAULT 100,
      trophies   INT NOT NULL DEFAULT 0,
      season     INT NOT NULL DEFAULT 1,
      cards      JSONB NOT NULL DEFAULT '{}',
      chests     JSONB NOT NULL DEFAULT '[]',
      updated_at TIMESTAMP NOT NULL DEFAULT now()
    );
  `);
  const { Pool } = db.adapters.createPg();
  const pool = new Pool();
  const repo = createProgressRepository(pool);
  const service = createProgressionService(repo, createChestFactory(() => 0.5));
  return createApp(service);
}

let app;
beforeEach(() => { app = buildApp(); });

describe('reglas puras', () => {
  it('liga por trofeos', () => {
    expect(leagueOf(0).name).toBe('Umbral');
    expect(leagueOf(5000).name).toBe('Pesadilla');
  });
  it('canUpgrade respeta cartas y oro', () => {
    expect(canUpgrade(1, 2, 20)).toBe(true);
    expect(canUpgrade(1, 1, 999)).toBe(false);
    expect(canUpgrade(7, 999, 999)).toBe(false);
  });
});

describe('progression-service (HTTP + pg-mem)', () => {
  it('perfil por defecto de un jugador nuevo', async () => {
    const r = await request(app).get('/progress').query({ player: 'Nuevo' });
    expect(r.status).toBe(200);
    expect(r.body.progress.gold).toBeGreaterThanOrEqual(100);
    expect(r.body.progress.trophies).toBe(0);
    expect(r.body.progress.league.name).toBe('Umbral');
    expect(r.body.progress.collection.zombie.level).toBe(1);
  });

  it('sin jugador -> 400', async () => {
    const r = await request(app).get('/progress');
    expect(r.status).toBe(400);
  });

  it('ganar otorga oro, trofeos y cofre', async () => {
    const r = await request(app).post('/progress/award').send({ player: 'Ganador', result: 'win', crownsFor: 3 });
    expect(r.status).toBe(200);
    expect(r.body.reward.gold).toBe(25);
    expect(r.body.reward.trophies).toBe(30);
    expect(r.body.reward.chest).toBe('gold');
    expect(r.body.progress.chests).toEqual(['gold']);
  });

  it('perder no baja de 0 trofeos', async () => {
    const r = await request(app).post('/progress/award').send({ player: 'Perdedor', result: 'lose' });
    expect(r.body.progress.trophies).toBe(0);
    expect(r.body.reward.chest).toBe('wood');
  });

  it('abrir cofre da oro + cartas y lo consume', async () => {
    await request(app).post('/progress/award').send({ player: 'P', result: 'win', crownsFor: 3 });
    const r = await request(app).post('/progress/chest').send({ player: 'P', index: 0 });
    expect(r.status).toBe(200);
    expect(r.body.progress.chests).toHaveLength(0);
    const total = Object.values(r.body.reward.cards).reduce((s, n) => s + n, 0);
    expect(total).toBeGreaterThanOrEqual(18);
    expect(r.body.reward.gold).toBeGreaterThanOrEqual(120);
  });

  it('abrir índice inválido -> 400', async () => {
    const r = await request(app).post('/progress/chest').send({ player: 'Vacio', index: 0 });
    expect(r.status).toBe(400);
  });

  it('mejorar una carta consume cartas + oro y sube de nivel', async () => {
    // Gana + abre un cofre de oro (RNG determinista -> reparte cartas suficientes).
    await request(app).post('/progress/award').send({ player: 'Mej', result: 'win', crownsFor: 3 });
    await request(app).post('/progress/chest').send({ player: 'Mej', index: 0 });
    const prog = (await request(app).get('/progress').query({ player: 'Mej' })).body.progress;
    const cardId = Object.keys(prog.collection).find((id) => prog.collection[id].count >= 2);
    expect(cardId).toBeTruthy();

    const before = prog.collection[cardId].count;
    const r = await request(app).post('/progress/upgrade').send({ player: 'Mej', card: cardId });
    expect(r.status).toBe(200);
    expect(r.body.progress.collection[cardId].level).toBe(2);
    expect(r.body.progress.collection[cardId].count).toBeLessThan(before);
  });

  it('mejorar carta inexistente -> 400', async () => {
    const r = await request(app).post('/progress/upgrade').send({ player: 'X', card: 'no-existe' });
    expect(r.status).toBe(400);
  });
});
