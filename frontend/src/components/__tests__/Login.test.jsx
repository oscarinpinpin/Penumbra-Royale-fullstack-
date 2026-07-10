import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Login from '../Login.jsx';
import { api } from '../../api.js';

vi.mock('../../api.js', () => ({
  api: { register: vi.fn(), login: vi.fn() },
}));

beforeEach(() => { vi.clearAllMocks(); });

describe('Login', () => {
  it('registra y devuelve la sesión', async () => {
    api.register.mockResolvedValue({ token: 'tok', username: 'Bob' });
    const onAuth = vi.fn();
    render(<Login onAuth={onAuth} onBack={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('usuario'), { target: { value: 'Bob' } });
    fireEvent.change(screen.getByLabelText('contraseña'), { target: { value: 'secreto' } });
    fireEvent.click(screen.getByText('CREAR CUENTA'));
    await waitFor(() => expect(onAuth).toHaveBeenCalledWith({ token: 'tok', username: 'Bob' }));
    expect(api.register).toHaveBeenCalledWith('Bob', 'secreto');
  });

  it('muestra el error de login', async () => {
    api.login.mockRejectedValue(new Error('credenciales inválidas'));
    render(<Login onAuth={vi.fn()} onBack={vi.fn()} />);
    fireEvent.click(screen.getByText('ENTRAR'));
    await waitFor(() => expect(screen.getByText('credenciales inválidas')).toBeInTheDocument());
  });

  it('vuelve al menú', () => {
    const onBack = vi.fn();
    render(<Login onAuth={vi.fn()} onBack={onBack} />);
    fireEvent.click(screen.getByText('VOLVER'));
    expect(onBack).toHaveBeenCalled();
  });
});
