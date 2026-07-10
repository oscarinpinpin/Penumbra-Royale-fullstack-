import { useState, useEffect } from 'react';
import { api } from '../api.js';

export default function Ranking({ onBack }) {
  const [rows, setRows] = useState([]);
  const [stats, setStats] = useState(null);
  const [mode, setMode] = useState('');
  const [status, setStatus] = useState('Cargando…');

  useEffect(() => {
    let alive = true;
    setStatus('Cargando…');
    Promise.all([api.leaderboard({ mode, limit: 20 }), api.stats()])
      .then(([lb, st]) => {
        if (!alive) return;
        setRows(lb.leaderboard || []);
        setStats(st);
        setStatus('');
      })
      .catch(() => alive && setStatus('Sin conexión con el ranking.'));
    return () => { alive = false; };
  }, [mode]);

  return (
    <section className="panel wide">
      <h2>🏆 RANKING</h2>
      {stats && (
        <div className="stats">
          <span>Partidas: <b>{stats.total}</b></span>
          <span>Victorias: <b>{stats.wins}</b></span>
          <span>Mejor: <b>{stats.best}</b></span>
        </div>
      )}
      <div className="diff-row">
        {[['', 'TODOS'], ['solo', 'SOLO'], ['online', 'ONLINE']].map(([m, label]) => (
          <button key={m} className={'btn diff' + (mode === m ? ' active' : '')} onClick={() => setMode(m)}>{label}</button>
        ))}
      </div>
      {status && <div className="status">{status}</div>}
      <table className="rank">
        <thead><tr><th>#</th><th>Jugador</th><th>Modo</th><th>Puntos</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i}><td>{i + 1}</td><td>{r.player}</td><td>{r.mode}</td><td>{r.score}</td></tr>
          ))}
          {!rows.length && !status && <tr><td colSpan={4}>Sin partidas todavía.</td></tr>}
        </tbody>
      </table>
      <button className="btn ghost" onClick={onBack}>VOLVER</button>
    </section>
  );
}
