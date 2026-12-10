import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { notifySessionExpired } from '../services/session';
import { AuthMeResponse } from '../types/auth';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider, useAuth } from './AuthContext';

const ME: AuthMeResponse = {
  id: 'uuid-membro',
  name: 'Membro',
  email: 'membro@asciiej.com.br',
  roleTitle: 'Dev',
  systemRole: 'MEMBRO',
  department: 'PROJETOS',
  avatarUrl: null,
  isPresidencia: false,
  isDirector: false,
  canAccessFinance: false,
  isMember: true,
};

function SessionProbe() {
  const { isAuthenticated } = useAuth();
  return <p>{isAuthenticated ? 'logado' : 'deslogado'}</p>;
}

describe('AuthProvider — sessão expirada', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('encerra a sessão quando uma chamada autenticada recebe 401', async () => {
    localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'jwt-valido');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ME }),
    );

    render(
      <AuthProvider>
        <SessionProbe />
      </AuthProvider>,
    );
    expect(await screen.findByText('logado')).toBeInTheDocument();

    act(() => notifySessionExpired());

    await waitFor(() => expect(screen.getByText('deslogado')).toBeInTheDocument());
    expect(localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)).toBeNull();
  });
});
