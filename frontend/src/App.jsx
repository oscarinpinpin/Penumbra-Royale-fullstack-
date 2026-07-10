import { useState, useEffect, useCallback } from 'react';
import Home from './components/Home.jsx';
import Login from './components/Login.jsx';
import Ranking from './components/Ranking.jsx';
import Collection from './components/Collection.jsx';
import Game from './components/Game.jsx';
import { api } from './api.js';

export default function App() {
  const [view, setView] = useState('home');
  const [name, setName] = useState(() => localStorage.getItem('pr_name') || '');
  const [token, setToken] = useState(() => localStorage.getItem('pr_token') || null);
  const [username, setUsername] = useState(() => localStorage.getItem('pr_user') || null);
  const [difficulty, setDifficulty] = useState(1);
  const [levels, setLevels] = useState({});

  const playerName = username || name.trim() || 'Anónimo';

  useEffect(() => { localStorage.setItem('pr_name', name); }, [name]);

  // Carga los niveles de carta de la progresión (para el modo solo).
  const refreshLevels = useCallback(() => {
    api.getProgress(playerName, token)
      .then(({ progress }) => {
        const lv = {};
        for (const id in progress.collection) lv[id] = progress.collection[id].level;
        setLevels(lv);
      })
      .catch(() => setLevels({}));
  }, [playerName, token]);

  useEffect(() => { refreshLevels(); }, [refreshLevels, view]);

  function onAuth({ token: t, username: u }) {
    setToken(t); setUsername(u);
    localStorage.setItem('pr_token', t);
    localStorage.setItem('pr_user', u);
    setView('home');
  }
  function logout() {
    if (token) api.logout(token).catch(() => {});
    setToken(null); setUsername(null);
    localStorage.removeItem('pr_token'); localStorage.removeItem('pr_user');
  }

  return (
    <div className="app">
      {view === 'home' && (
        <Home
          playerName={playerName} name={name} setName={setName} username={username}
          difficulty={difficulty} setDifficulty={setDifficulty}
          onNavigate={setView} onLogout={logout}
        />
      )}
      {view === 'login' && <Login onAuth={onAuth} onBack={() => setView('home')} />}
      {view === 'ranking' && <Ranking playerName={playerName} onBack={() => setView('home')} />}
      {view === 'collection' && <Collection playerName={playerName} token={token} onBack={() => setView('home')} />}
      {view === 'game' && (
        <Game
          difficulty={difficulty} levels={levels} playerName={playerName} token={token}
          onExit={() => setView('home')}
        />
      )}
    </div>
  );
}
