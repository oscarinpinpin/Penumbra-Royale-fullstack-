import { useRef, useEffect, useState } from 'react';
import { createEngine } from '../engine/controller.js';
import { audio } from '../engine/audio/audio.js';
import { CARDS } from '../engine/config/cards.js';
import { api } from '../api.js';

export default function Game({ difficulty, levels, playerName, token, onExit }) {
  const canvasRef = useRef(null);
  const engineRef = useRef(null);
  const [hud, setHud] = useState(null);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const engine = createEngine(canvasRef.current, {
      difficulty, cardLevels: levels, audio,
      onHud: setHud,
      onEnd: async (summary) => {
        setResult({ ...summary, submitting: true });
        try {
          const { score, rank, reward } = await api.submitScore({ player: playerName, token: token || undefined, ...summary });
          setResult({ ...summary, score: score.score, rank, reward, submitting: false });
        } catch {
          setResult({ ...summary, submitting: false, error: true });
        }
      },
    });
    engineRef.current = engine;
    engine.start();
    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);
    return () => { engine.stop(); window.removeEventListener('resize', onResize); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="game">
      <canvas
        ref={canvasRef} className="board"
        onClick={(e) => engineRef.current?.handleTap(e.clientX, e.clientY)}
        onPointerMove={(e) => engineRef.current?.setAim(e.clientX, e.clientY)}
      />
      {hud && <Hud hud={hud} onSelect={(i) => engineRef.current?.selectCard(i)} />}
      {result && <Result result={result} onExit={onExit} onRematch={() => { setResult(null); engineRef.current?.start(); }} />}
      <button className="btn ghost exit" onClick={onExit}>⏻ Salir</button>
    </div>
  );
}

function Hud({ hud, onSelect }) {
  const mm = Math.floor(hud.time / 60);
  const ss = String(Math.floor(hud.time % 60)).padStart(2, '0');
  return (
    <>
      <div className="topbar">
        <span className="crowns">👑 {hud.crownsP} — {hud.crownsE} 👑</span>
        <span className="timer">{mm}:{ss}</span>
      </div>
      {hud.msg && <div className="game-msg">{hud.msg}</div>}
      <div className="bottombar">
        <div className="bars">
          <div className="bar elixir"><div className="fill" style={{ width: `${(hud.elixir / 10) * 100}%` }} /><span>⚡ {hud.elixir.toFixed(1)}</span></div>
          <div className="bar sanity"><div className="fill" style={{ width: `${hud.sanity}%` }} /><span>🧠 {Math.floor(hud.sanity)}%</span></div>
        </div>
        <div className="hand">
          {hud.hand.map((idx, i) => {
            const c = CARDS[idx];
            const cant = c.cost > hud.elixir;
            return (
              <button
                key={i}
                className={'hcard' + (hud.selCard === i ? ' sel' : '') + (cant ? ' cant' : '')}
                onClick={() => onSelect(i)}
              >
                <span className="hc-cost">{c.cost}</span>
                <span className="hc-ico">{c.icon}</span>
                <span className="hc-name">{c.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}

function Result({ result, onExit, onRematch }) {
  const title = result.result === 'win' ? '◆ VICTORIA' : result.result === 'lose' ? '💀 DERROTA' : '◆ EMPATE';
  return (
    <div className="overlay">
      <div className="panel result">
        <h2>{title}</h2>
        <p>Coronas {result.crownsFor}–{result.crownsAgainst} · Cordura {result.sanity}% · {result.durationSec}s</p>
        {result.submitting && <p className="status">Registrando…</p>}
        {result.error && <p className="status err">Sin conexión con el servidor.</p>}
        {result.score != null && (
          <p className="status">
            Puntuación <b>{result.score}</b> · Posición #{result.rank}
            {result.reward && <> · 🪙+{result.reward.gold} 🏆{result.reward.trophies >= 0 ? '+' : ''}{result.reward.trophies}{result.reward.chest ? ` · cofre ${result.reward.chest}` : ''}</>}
          </p>
        )}
        <button className="btn" onClick={onRematch}>REVANCHA</button>
        <button className="btn ghost" onClick={onExit}>MENÚ</button>
      </div>
    </div>
  );
}
