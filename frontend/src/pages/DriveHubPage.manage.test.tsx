import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../hooks/AuthContext';
import { AuthMeResponse } from '../types/auth';
import { DriveCard } from '../types/drive';
import { DriveHubPage } from './DriveHubPage';

const MOCK_CARDS: DriveCard[] = [
  {
    id: 'card-1',
    title: 'Planilha Mestra',
    description: 'Controle geral da diretoria.',
    driveUrl: 'https://drive.google.com/drive/folders/ascii-planilha-mestra',
    category: 'PRESIDENCIA',
    createdAt: '2026-11-20T12:00:00.000Z',
    createdBy: { id: 'pres-1', name: 'Ana Carolina Souza' },
  },
  {
    id: 'card-2',
    title: 'Manual de Cultura',
    description: 'Onboarding e cultura da ASCII.',
    driveUrl: 'https://drive.google.com/drive/folders/ascii-cultura',
    category: 'GESTAO_DE_GENTE',
    createdAt: '2026-11-19T12:00:00.000Z',
    createdBy: { id: 'gg-1', name: 'Carla Mendes' },
  },
];

const MEMBER_USER: AuthMeResponse = {
  id: 'member-1',
  name: 'Gabriel Ferreira',
  email: 'gabriel@asciiej.com.br',
  roleTitle: 'Trainee',
  systemRole: 'MEMBRO',
  department: 'PROJETOS',
  avatarUrl: null,
  isPresidencia: false,
  isDirector: false,
  canAccessFinance: false,
  isMember: true,
};

const DIRECTOR_USER: AuthMeResponse = {
  id: 'proj-1',
  name: 'Mariana Oliveira',
  email: 'projetos@asciiej.com.br',
  roleTitle: 'Diretor',
  systemRole: 'DIRETOR',
  department: 'PROJETOS',
  avatarUrl: null,
  isPresidencia: false,
  isDirector: true,
  canAccessFinance: false,
  isMember: false,
};

interface SetupOptions {
  failDelete?: boolean;
}

function setupDriveHub(currentUser: AuthMeResponse, options: SetupOptions = {}) {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'valid-jwt-token');

  const fetchMock = vi
    .fn()
    .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/me') && method === 'GET') {
        return { ok: true, status: 200, json: async () => currentUser };
      }

      if (url.endsWith('/drive-cards') && method === 'GET') {
        return { ok: true, status: 200, json: async () => MOCK_CARDS };
      }

      if (url.endsWith('/drive-cards/card-1') && method === 'PATCH') {
        const body = JSON.parse(init?.body as string) as Record<string, unknown>;
        return {
          ok: true,
          status: 200,
          json: async () => ({ ...MOCK_CARDS[0], ...body }),
        };
      }

      if (url.endsWith('/drive-cards/card-1') && method === 'DELETE') {
        if (options.failDelete) {
          return {
            ok: false,
            status: 403,
            json: async () => ({ statusCode: 403, message: 'Forbidden resource' }),
          };
        }
        return { ok: true, status: 204, json: async () => ({}) };
      }

      return { ok: true, status: 200, json: async () => ({}) };
    });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function renderDriveHub() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <DriveHubPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

async function waitForCards() {
  await waitFor(() => {
    expect(screen.getByText('Planilha Mestra')).toBeInTheDocument();
  });
}

function findCall(fetchMock: ReturnType<typeof setupDriveHub>, suffix: string, method: string) {
  return fetchMock.mock.calls.find(
    (call) => String(call[0]).endsWith(suffix) && call[1]?.method === method,
  );
}

describe('DriveHubPage: edição e exclusão de cards', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('exibe o rótulo "Gestão de Gente" no card e no filtro de diretoria', async () => {
    setupDriveHub(MEMBER_USER);
    renderDriveHub();
    await waitForCards();

    const filterGroup = screen.getByRole('group', { name: 'Filtrar por diretoria' });
    fireEvent.click(within(filterGroup).getByRole('button', { name: 'Gestão de Gente' }));

    expect(screen.getByText('Manual de Cultura')).toBeInTheDocument();
    expect(screen.queryByText('Planilha Mestra')).not.toBeInTheDocument();
  });

  it('MEMBRO comum não deve ver o botão de editar card', async () => {
    setupDriveHub(MEMBER_USER);
    renderDriveHub();
    await waitForCards();

    expect(screen.queryByRole('button', { name: /Editar card/ })).not.toBeInTheDocument();
  });

  it('DIRETOR deve editar o card via PATCH /drive-cards/:id e ver a alteração sem recarregar', async () => {
    const fetchMock = setupDriveHub(DIRECTOR_USER);
    renderDriveHub();
    await waitForCards();

    fireEvent.click(screen.getByRole('button', { name: 'Editar card Planilha Mestra' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('Título')).toHaveValue('Planilha Mestra');

    fireEvent.change(within(dialog).getByLabelText('Título'), {
      target: { value: 'Planilha Mestra 2026' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Planilha Mestra 2026')).toBeInTheDocument();

    const patchCall = findCall(fetchMock, '/drive-cards/card-1', 'PATCH');
    expect(patchCall).toBeDefined();
    const headers = patchCall?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer valid-jwt-token');
    expect(JSON.parse(patchCall?.[1]?.body as string)).toEqual({
      title: 'Planilha Mestra 2026',
      description: 'Controle geral da diretoria.',
      driveUrl: 'https://drive.google.com/drive/folders/ascii-planilha-mestra',
      category: 'PRESIDENCIA',
    });
  });

  it('DIRETOR deve excluir o card via DELETE /drive-cards/:id após confirmar', async () => {
    const fetchMock = setupDriveHub(DIRECTOR_USER);
    renderDriveHub();
    await waitForCards();

    fireEvent.click(screen.getByRole('button', { name: 'Editar card Planilha Mestra' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir card' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar exclusão' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.queryByText('Planilha Mestra')).not.toBeInTheDocument();
    expect(screen.getByText('Manual de Cultura')).toBeInTheDocument();

    const deleteCall = findCall(fetchMock, '/drive-cards/card-1', 'DELETE');
    expect(deleteCall).toBeDefined();
    const headers = deleteCall?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer valid-jwt-token');
  });

  it('mantém o modal aberto e mostra o erro quando a API recusa a exclusão', async () => {
    setupDriveHub(DIRECTOR_USER, { failDelete: true });
    renderDriveHub();
    await waitForCards();

    fireEvent.click(screen.getByRole('button', { name: 'Editar card Planilha Mestra' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Excluir card' }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar exclusão' }));

    await waitFor(() => {
      expect(within(dialog).getByRole('alert')).toHaveTextContent('Forbidden resource');
    });
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getAllByText('Planilha Mestra').length).toBeGreaterThan(0);
  });
});
