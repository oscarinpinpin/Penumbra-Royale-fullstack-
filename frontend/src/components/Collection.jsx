import { useState, useEffect, useCallback } from 'react';
import { api } from '../api.js';
import { CARDS } from '../engine/config/cards.js';
import { STEP_REQ, UPGRADE_GOLD, MAX_LEVEL, canUpgrade, levelMultiplier } from '../engine/config/progression.js';

const byId = Object.fromEntries(CARDS.map((c) => [c.id, c]));

// Metadatos visuales por tipo de cofre: color, brillo y nombre mostrado.
const CHEST_META = {
  wood:   { name: 'Cofre de Madera', icon: '📦', cls: 'wood' },
  silver: { name: 'Cofre de Plata',  icon: '🎁', cls: 'silver' },
  gold:   { name: 'Cofre de Oro',    icon: '🏆', cls: 'gold' },
};

// Marco de color por rareza de carta (coincide con RARITY del engine).
const RARITY_META = {
  common:    { label: 'Común',      cls: 'r-common' },
  rare:      { label: 'Rara',       cls: 'r-rare' },
  epic:      { label: 'Épica',      cls: 'r-epic' },
  legendary: { label: 'Legendaria', cls: 'r-legendary' },
};

export default function Collection({ playerName, token, onBack }) {
  const [progress, setProgress] = useState(null);
  const [status, setStatus] = useState('Cargando…');
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(null);   // índice de cofre en animación de apertura
  const [reveal, setReveal] = useState(null);      // { kind, gold, cards } listo para mostrar en modal

  const load = useCallback(() => {
    api.getProgress(playerName, token)
      .then(({ progress: p }) => { setProgress(p); setStatus(''); })
      .catch(() => setStatus('Sin conexión con la progresión.'));
  }, [playerName, token]);

  useEffect(() => { load(); }, [load]);

  async function openChest(i) {
    if (busy) return;
    const kind = progress.chests[i];
    setBusy(true); setOpening(i); setStatus('');
    try {
      // Pequeña pausa para lucir la animación de apertura del cofre.
      const [{ progress: p, reward }] = await Promise.all([
        api.openChest(i, playerName, token),
        new Promise((r) => setTimeout(r, 380)),
      ]);
      setProgress(p);
      setReveal({ kind, gold: reward.gold, cards: reward.cards });
    } catch {
      setStatus('No se pudo abrir el cofre.');
    }
    setOpening(null);
    setBusy(false);
  }

  async function upgrade(id) {
    if (busy) return; setBusy(true); setStatus('Mejorando…');
    try {
      const { progress: p } = await api.upgradeCard(id, playerName, token);
      setProgress(p);
      setStatus(`¡${byId[id]?.name || 'Carta'} mejorada!`);
    } catch { setStatus('No se pudo mejorar (¿oro o cartas insuficientes?).'); }
    setBusy(false);
  }

  if (!progress) return <section className="panel"><h2>🗃 COLECCIÓN</h2><div className="status">{status}</div><button className="btn ghost" onClick={onBack}>VOLVER</button></section>;

  const lg = progress.league;
  return (
    <section className="panel wide">
      <h2>🗃 COLECCIÓN</h2>
      <div className="col-head">
        <div className="stat">🪙 <b>{progress.gold}</b> oro</div>
        <div className="stat">🏆 <b>{progress.trophies}</b> trofeos</div>
        <div className="stat">{lg.icon} <b>{lg.name}</b> liga</div>
        <div className="stat">📅 <b>{progress.season}</b> temporada</div>
      </div>

      <h3>Cofres</h3>
      <div className="chests">
        {[0, 1, 2, 3].map((i) => {
          const kind = progress.chests[i];
          if (!kind) return <div key={i} className="chest empty">—</div>;
          const meta = CHEST_META[kind] || CHEST_META.wood;
          const isOpening = opening === i;
          return (
            <button
              key={i}
              className={`chest ${meta.cls}${isOpening ? ' opening' : ''}`}
              disabled={busy}
              onClick={() => openChest(i)}
              title={meta.name}
            >
              <span className="chest-glow" />
              <span className="chest-ico">{meta.icon}</span>
              <span className="chest-name">{meta.name}</span>
              <span className="chest-cta">{isOpening ? '···' : 'ABRIR'}</span>
            </button>
          );
        })}
      </div>

      <h3>Cartas</h3>
      <div className="cards">
        {CARDS.map((c) => {
          const st = progress.collection[c.id] || { count: 0, level: 1 };
          const max = st.level >= MAX_LEVEL;
          const req = max ? 0 : STEP_REQ[st.level];
          const gold = max ? 0 : UPGRADE_GOLD[st.level];
          const m = levelMultiplier(st.level);
          const up = canUpgrade(st.level, st.count, progress.gold);
          const rarity = RARITY_META[c.rarity] || RARITY_META.common;
          const pct = max ? 100 : Math.min(100, Math.round((st.count / Math.max(1, req)) * 100));
          return (
            <div key={c.id} className={`card ${rarity.cls}`}>
              <div className="c-rarity">{rarity.label}</div>
              <div className="c-top"><span className="c-ico">{c.icon}</span><span className="c-lvl">Nv {st.level}{max ? ' MÁX' : ''}</span></div>
              <div className="c-name">{c.name}</div>
              <div className="c-stat">❤ {Math.round(c.hp * m)}{c.dmg ? ` · ⚔ ${Math.round(c.dmg * m)}` : ''}</div>
              {!max && (
                <div className="c-bar"><div className="c-bar-fill" style={{ width: `${pct}%` }} /></div>
              )}
              <div className="c-prog">{max ? 'Máx' : `${st.count}/${req} · 🪙${gold}`}</div>
              <button className="btn tiny" disabled={!up || busy} onClick={() => upgrade(c.id)}>MEJORAR</button>
            </div>
          );
        })}
      </div>

      <div className="status">{status}</div>
      <button className="btn ghost" onClick={onBack}>VOLVER</button>

      {reveal && (
        <div className="overlay reveal-overlay" onClick={() => setReveal(null)}>
          <div className={`reveal-box ${CHEST_META[reveal.kind]?.cls || 'wood'}`} onClick={(e) => e.stopPropagation()}>
            <div className="reveal-ico">{CHEST_META[reveal.kind]?.icon}</div>
            <h3>{CHEST_META[reveal.kind]?.name}</h3>
            <div className="reveal-gold">🪙 +{reveal.gold} oro</div>
            <div className="reveal-cards">
              {Object.entries(reveal.cards).map(([id, n]) => {
                const c = byId[id];
                const rarity = RARITY_META[c?.rarity] || RARITY_META.common;
                return (
                  <div key={id} className={`reveal-card ${rarity.cls}`}>
                    <span className="rc-ico">{c?.icon || '❓'}</span>
                    <span className="rc-n">×{n}</span>
                  </div>
                );
              })}
            </div>
            <button className="btn big" onClick={() => setReveal(null)}>CONTINUAR</button>
          </div>
        </div>
      )}
    </section>
  );
}
