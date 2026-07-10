import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';

const GAME = 'http://game:8081';
const PROG = 'http://prog:8082';

/** Respuesta tipo fetch a partir de {status, data}. */
function reply(status, data) {
  return { status, ok: status < 400, text: async () => JSON.stringify(data) };
}

/**
 * fetch falso que enruta por URL y registra las llamadas para poder verificar
 * la AGREGACIÓN del BFF (que reparte a los dos microservicios).
 */
function fakeFetch(calls) {
  return async (url, opts = {}) => {
    const u = new URL(url);
    const method = opts.method || 'GET';
    const body = opts.body ? JSON.parse(opts.body) : undefined;
    calls.push({ url: u.origin + u.pathname, method, body, query: Object.fromEntries(u.searchParams) });

    // game-service
    if (u.port === '8081') {
      if (u.pathname === '/register') return reply(201, { token: 'tok', username: 'Bob' });
      if (u.pathname === '/scores') return reply(201, { score: { id: 1, player: 'Verificado', score: 1750 }, rank: 3 });
      if (u.pathname === '/leaderboard') return reply(200, { leaderboard: [{ player: 'A', score: 900 }] });
      if (u.pathname === '/stats') return reply(200, { total: 5, wins: 2, winRate: 0.4, best: 900 });
    }
    // progression-service
    if (u.port === '8082') {
      if (u.pathname === '/progress/award') return reply(200, { progress: { gold: 125, trophies: 30 }, reward: { gold: 25, trophies: 30, chest: 'gold' } });
      if (u.pathname === '/progress') return reply(200, { progress: { gold: 100, trophies: 0 } });
    }
    return reply(404, { error: 'no encontrado' });
  };
}

function build() {
  const calls = [];
  const app = createApp({ gameBase: GAME, progressionBase: PROG, fetchImpl: fakeFetch(calls) });
  return { app, calls };
}

describe('BFF gateway', () => {
  it('enruta el registro al game-service', async () => {
    const { app } = build();
    const r = await request(app).post('/api/register').send({ username: 'Bob', password: 'x' });
    expect(r.status).toBe(201);
    expect(r.body.token).toBe('tok');
  });

  it('enruta el leaderboard al game-service', async () => {
    const { app } = build();
    const r = await request(app).get('/api/leaderboard').query({ mode: 'solo' });
    expect(r.status).toBe(200);
    expect(r.body.leaderboard[0].player).toBe('A');
  });

  it('AGREGA registrar partida: game-service + progression-service en una respuesta', async () => {
    const { app, calls } = build();
    const r = await request(app).post('/api/scores')
      .send({ player: 'Bob', difficulty: 1, result: 'win', crownsFor: 3 });

    expect(r.status).toBe(201);
    // Combina ambas respuestas:
    expect(r.body.score.score).toBe(1750);
    expect(r.body.rank).toBe(3);
    expect(r.body.reward.chest).toBe('gold');
    expect(r.body.progress.trophies).toBe(30);

    // Verifica el fan-out: llamó a los DOS microservicios...
    const scoresCall = calls.find((c) => c.url.endsWith(':8081/scores'));
    const awardCall = calls.find((c) => c.url.endsWith(':8082/progress/award'));
    expect(scoresCall).toBeTruthy();
    expect(awardCall).toBeTruthy();
    // ...y usó el nombre VERIFICADO que devolvió el game-service para la progresión.
    expect(awardCall.body.player).toBe('Verificado');
    expect(awardCall.body.result).toBe('win');
  });

  it('si el game-service rechaza la partida, NO otorga progresión', async () => {
    const calls = [];
    const failFetch = async (url, opts) => {
      const u = new URL(url);
      calls.push({ url: u.origin + u.pathname });
      if (u.pathname === '/scores') return reply(400, { error: 'dificultad inválida' });
      return reply(200, {});
    };
    const app = createApp({ gameBase: GAME, progressionBase: PROG, fetchImpl: failFetch });
    const r = await request(app).post('/api/scores').send({ difficulty: 9, result: 'win' });
    expect(r.status).toBe(400);
    expect(calls.some((c) => c.url.includes('/progress/award'))).toBe(false);
  });

  it('enruta la progresión al progression-service', async () => {
    const { app } = build();
    const r = await request(app).get('/api/progress').query({ player: 'Bob' });
    expect(r.status).toBe(200);
    expect(r.body.progress.gold).toBe(100);
  });
});
