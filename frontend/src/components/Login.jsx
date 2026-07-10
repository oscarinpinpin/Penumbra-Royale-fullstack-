import { useState } from 'react';
import { api } from '../api.js';

export default function Login({ onAuth, onBack }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(kind) {
    setBusy(true); setStatus('');
    try {
      const res = kind === 'register'
        ? await api.register(username, password)
        : await api.login(username, password);
      onAuth(res);
    } catch (e) {
      setStatus(e.message || 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>👤 CUENTA</h2>
      <p className="subtitle">Crea una cuenta para puntuar con tu nombre verificado.</p>
      <label className="field"><span>Usuario</span>
        <input aria-label="usuario" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={16} />
      </label>
      <label className="field"><span>Contraseña</span>
        <input aria-label="contraseña" type="password" value={password} onChange={(e) => setPassword(e.target.value)} maxLength={40} />
      </label>
      {status && <div className="status err">{status}</div>}
      <button className="btn" disabled={busy} onClick={() => submit('login')}>ENTRAR</button>
      <button className="btn" disabled={busy} onClick={() => submit('register')}>CREAR CUENTA</button>
      <button className="btn ghost" onClick={onBack}>VOLVER</button>
    </section>
  );
}
