import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Ranking from '../Ranking.jsx';
import Collection from '../Collection.jsx';
import { api } from '../../api.js';

vi.mock('../../api.js', () => ({
  api: {
    leaderboard: vi.fn(), stats: vi.fn(),
    getProgress: vi.fn(), openChest: vi.fn(), upgradeCard: vi.fn(),
  },
}));

beforeEach(() => { vi.clearAllMocks(); });

const sampleProgress = {
  player: 'Bob', gold: 130, trophies: 30, season: 1,
  league: { name: 'Umbral', icon: '🚪' },
  chests: ['gold'],
  collection: { zombie: { count: 2, level: 1 } },
};

describe('Ranking', () => {
  it('muestra las filas del leaderboard', async () => {
    api.leaderboard.mockResolvedValue({ leaderboard: [{ id: 1, player: 'Ana', mode: 'solo', score: 1500 }] });
    api.stats.mockResolvedValue({ total: 3, wins: 1, winRate: 0.33, best: 3000 });
    render(<Ranking playerName="Bob" onBack={vi.fn()} />);
    await waitFor(() => expect(screen.getByText('Ana')).toBeInTheDocument());
    expect(screen.getByText('1500')).toBeInTheDocument();
  });
});

describe('Collection', () => {
  it('muestra oro/liga y abre un cofre', async () => {
    api.getProgress.mockResolvedValue({ progress: sampleProgress });
    api.openChest.mockResolvedValue({
      progress: { ...sampleProgress, chests: [], gold: 200 },
      reward: { gold: 70, cards: { zombie: 4 } },
    });
    render(<Collection playerName="Bob" token={null} onBack={vi.fn()} />);
    await waitFor(() => expect(screen.getByText('130')).toBeInTheDocument());
    expect(screen.getByText('Umbral')).toBeInTheDocument();

    fireEvent.click(screen.getByText('ABRIR'));
    await waitFor(() => expect(api.openChest).toHaveBeenCalledWith(0, 'Bob', null));
    await waitFor(() => expect(screen.getByText(/\+70 oro/)).toBeInTheDocument());
    expect(screen.getByText('×4')).toBeInTheDocument();
  });
});
