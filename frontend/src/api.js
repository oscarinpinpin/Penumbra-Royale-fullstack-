// Cliente de la API del BFF (mismo origen). El BFF agrega los microservicios.
const BASE = '/api';

async function req(path, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export const api = {
  register: (username, password) => req('/register', { method: 'POST', body: { username, password } }),
  login: (username, password) => req('/login', { method: 'POST', body: { username, password } }),
  logout: (token) => req('/logout', { method: 'POST', body: { token } }),
  me: (token) => req('/me?token=' + encodeURIComponent(token)),

  leaderboard: (params = {}) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== ''));
    return req('/leaderboard?' + q.toString());
  },
  stats: () => req('/stats'),
  submitScore: (payload) => req('/scores', { method: 'POST', body: payload }),

  getProgress: (player, token) => {
    const q = new URLSearchParams();
    if (token) q.set('token', token); else if (player) q.set('player', player);
    return req('/progress?' + q.toString());
  },
  openChest: (index, player, token) => req('/progress/chest', { method: 'POST', body: { index, player, token } }),
  upgradeCard: (card, player, token) => req('/progress/upgrade', { method: 'POST', body: { card, player, token } }),
};
