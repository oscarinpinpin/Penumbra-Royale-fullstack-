import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Home from '../Home.jsx';

function setup(props = {}) {
  const onNavigate = vi.fn();
  const setDifficulty = vi.fn();
  const setName = vi.fn();
  render(
    <Home
      playerName="Anónimo" name="" setName={setName} username={null}
      difficulty={1} setDifficulty={setDifficulty}
      onNavigate={onNavigate} onLogout={vi.fn()}
      {...props}
    />,
  );
  return { onNavigate, setDifficulty, setName };
}

describe('Home', () => {
  it('muestra el título y el jugador actual', () => {
    setup();
    expect(screen.getByText(/PENUMBRA ROYALE/)).toBeInTheDocument();
    expect(screen.getByText('Anónimo')).toBeInTheDocument();
  });

  it('navega a JUGAR', () => {
    const { onNavigate } = setup();
    fireEvent.click(screen.getByText('⚔ JUGAR'));
    expect(onNavigate).toHaveBeenCalledWith('game');
  });

  it('cambia la dificultad', () => {
    const { setDifficulty } = setup();
    fireEvent.click(screen.getByText('DIFÍCIL'));
    expect(setDifficulty).toHaveBeenCalledWith(2);
  });

  it('deshabilita el nombre si hay sesión', () => {
    setup({ username: 'Heroe' });
    expect(screen.getByLabelText('nombre')).toBeDisabled();
    expect(screen.getByText(/Salir de Heroe/)).toBeInTheDocument();
  });
});
