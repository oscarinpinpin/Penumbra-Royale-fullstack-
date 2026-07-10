const DIFFS = [
  { id: 0, name: 'FÁCIL' },
  { id: 1, name: 'NORMAL' },
  { id: 2, name: 'DIFÍCIL' },
];

export default function Home({ playerName, name, setName, username, difficulty, setDifficulty, onNavigate, onLogout }) {
  return (
    <section className="panel home">
      <h1>🌑 PENUMBRA ROYALE</h1>
      <p className="subtitle">RTS de horror · arquitectura de microservicios</p>

      <label className="field">
        <span>Nombre</span>
        <input
          aria-label="nombre"
          value={username || name}
          disabled={!!username}
          onChange={(e) => setName(e.target.value)}
          placeholder="Anónimo"
          maxLength={20}
        />
      </label>

      <div className="diff-row" role="group" aria-label="dificultad">
        {DIFFS.map((d) => (
          <button
            key={d.id}
            className={'btn diff' + (difficulty === d.id ? ' active' : '')}
            onClick={() => setDifficulty(d.id)}
          >{d.name}</button>
        ))}
      </div>

      <button className="btn big" onClick={() => onNavigate('game')}>⚔ JUGAR</button>
      <button className="btn" onClick={() => onNavigate('collection')}>🗃 COLECCIÓN</button>
      <button className="btn" onClick={() => onNavigate('ranking')}>🏆 RANKING</button>

      {username
        ? <button className="btn ghost" onClick={onLogout}>Salir de {username}</button>
        : <button className="btn ghost" onClick={() => onNavigate('login')}>👤 Cuenta</button>}

      <p className="tag">Jugando como <b>{playerName}</b></p>
    </section>
  );
}
