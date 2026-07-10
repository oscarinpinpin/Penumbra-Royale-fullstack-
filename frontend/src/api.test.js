import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { api } from './api.js';

function mockFetch(status, data) {
  return vi.fn().mockResolvedValue({
    ok: status < 400,
    status,
    json: async () => data,
  });
}

beforeEach(() => { vi.restoreAllMocks(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe('api client', () => {
  it('login hace POST y devuelve el JSON', async () => {
    const f = mockFetch(200, { token: 't', username: 'Bob' });
    vi.stubGlobal('fetch', f);
    const res = await api.login('Bob', 'x');
    expect(res.username).toBe('Bob');
    const [url, opts] = f.mock.calls[0];
    expect(url).toBe('/api/login');
    expect(opts.method).toBe('POST');
    expect(JSON.parse(opts.body)).toEqual({ username: 'Bob', password: 'x' });
  });

  it('lanza el error del servidor', async () => {
    vi.stubGlobal('fetch', mockFetch(401, { error: 'credenciales inválidas' }));
    await expect(api.login('Bob', 'mala')).rejects.toThrow('credenciales inválidas');
  });

  it('getProgress usa token si está presente', async () => {
    const f = mockFetch(200, { progress: {} });
    vi.stubGlobal('fetch', f);
    await api.getProgress('Bob', 'tok');
    expect(f.mock.calls[0][0]).toContain('token=tok');
  });

  it('submitScore hace POST a /scores', async () => {
    const f = mockFetch(201, { score: {}, rank: 1 });
    vi.stubGlobal('fetch', f);
    await api.submitScore({ player: 'Bob', result: 'win' });
    expect(f.mock.calls[0][0]).toBe('/api/scores');
  });
});
