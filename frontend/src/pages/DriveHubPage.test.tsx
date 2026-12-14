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
    title: 'Atas das Reuniões Gerais',
    description: 'Atas e listas de presença das RGs de 2026/2.',
    driveUrl: 'https://drive.google.com/drive/folders/ascii-atas-rg',
    category: 'PRESIDENCIA',
    createdAt: '2026-11-20T12:00:00.000Z',
    createdBy: { id: 'pres-1', name: 'Ana Carolina Souza' },
  },
  {
    id: 'card-2',
    title: 'Fluxo de Caixa 2026',
    description: 'Planilhas de entradas e saídas do semestre.',
    driveUrl: 'https://drive.google.com/drive/folders/ascii-financeiro-2026',
    category: 'FINANCEIRO',
    createdAt: '2026-11-19T12:00:00.000Z',
    createdBy: { id: 'fin-1', name: 'Bruno Lima' },
  },
  {
    id: 'card-3',
    title: 'Blueprints dos Squads',
    description: 'Project Blueprints assinados e versões de trabalho.',
    driveUrl: 'https://drive.google.com/drive/folders/ascii-blueprints',
    category: 'PROJETOS',
    createdAt: '2026-11-18T12:00:00.000Z',
    createdBy: { id: 'proj-1', name: 'Mariana Oliveira' },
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
  failListOnce?: boolean;
}

function setupDriveHub(currentUser: AuthMeResponse, options: SetupOptions = {}) {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'valid-jwt-token');
  let listFailuresLeft = options.failListOnce ? 1 : 0;

  const fetchMock = vi
    .fn()
    .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/me') && method === 'GET') {
        return { ok: true, status: 200, json: async () => currentUser };
      }

      if (url.endsWith('/drive-cards') && method === 'GET') {
        if (listFailuresLeft > 0) {
          listFailuresLeft -= 1;
          return {
            ok: false,
            status: 500,
            json: async () => ({ statusCode: 500, message: 'Internal server error' }),
          };
        }
        return { ok: true, status: 200, json: async () => MOCK_CARDS };
      }

      if (url.endsWith('/drive-cards') && method === 'POST') {
        const body = JSON.parse(init?.body as string) as Record<string, unknown>;
        return {
          ok: true,
          status: 201,
          json: async () => ({
            id: 'card-new',
            ...body,
            createdAt: '2026-11-29T12:00:00.000Z',
            createdBy: { id: currentUser.id, name: currentUser.name },
          }),
        };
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
    expect(screen.getByText('Atas das Reuniões Gerais')).toBeInTheDocument();
  });
}

describe('DriveHubPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('deve carregar os cards de GET /drive-cards com o token do usuário logado', async () => {
    const fetchMock = setupDriveHub(MEMBER_USER);
    renderDriveHub();
    await waitForCards();

    expect(screen.getByText('Fluxo de Caixa 2026')).toBeInTheDocument();
    expect(screen.getByText('Blueprints dos Squads')).toBeInTheDocument();

    const listCall = fetchMock.mock.calls.find(
      (call) => String(call[0]).endsWith('/drive-cards') && (call[1]?.method ?? 'GET') === 'GET',
    );
    expect(listCall).toBeDefined();
    const headers = listCall?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer valid-jwt-token');
  });

  it('deve filtrar os cards instantaneamente pela Search Bar, no título e na descrição, sem diferenciar maiúsculas nem acentos', async () => {
    const fetchMock = setupDriveHub(MEMBER_USER);
    renderDriveHub();
    await waitForCards();
    const callsAfterLoad = fetchMock.mock.calls.length;

    const searchInput = screen.getByLabelText('Buscar pasta ou documento do Drive');

    fireEvent.change(searchInput, { target: { value: 'REUNIOES' } });
    expect(screen.getByText('Atas das Reuniões Gerais')).toBeInTheDocument();
    expect(screen.queryByText('Fluxo de Caixa 2026')).not.toBeInTheDocument();
    expect(screen.queryByText('Blueprints dos Squads')).not.toBeInTheDocument();

    fireEvent.change(searchInput, { target: { value: 'entradas e saídas' } });
    expect(screen.getByText('Fluxo de Caixa 2026')).toBeInTheDocument();
    expect(screen.queryByText('Atas das Reuniões Gerais')).not.toBeInTheDocument();

    // Filtragem local: digitar não dispara novas chamadas à API
    expect(fetchMock.mock.calls.length).toBe(callsAfterLoad);

    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(screen.getByText('Atas das Reuniões Gerais')).toBeInTheDocument();
    expect(screen.getByText('Fluxo de Caixa 2026')).toBeInTheDocument();
    expect(screen.getByText('Blueprints dos Squads')).toBeInTheDocument();
  });

  it('deve filtrar por partição (diretoria) e combinar com a busca', async () => {
    setupDriveHub(MEMBER_USER);
    renderDriveHub();
    await waitForCards();

    const filterGroup = screen.getByRole('group', { name: 'Filtrar por diretoria' });
    const partitionLabels = within(filterGroup)
      .getAllByRole('button')
      .map((button) => button.textContent);
    expect(partitionLabels).toEqual([
      'Todas',
      'Presidência',
      'Gestão de Gente',
      'Financeiro',
      'Projetos',
      'Comercial',
      'Geral',
    ]);

    const financeButton = within(filterGroup).getByRole('button', { name: 'Financeiro' });
    fireEvent.click(financeButton);
    expect(financeButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Fluxo de Caixa 2026')).toBeInTheDocument();
    expect(screen.queryByText('Atas das Reuniões Gerais')).not.toBeInTheDocument();
    expect(screen.queryByText('Blueprints dos Squads')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Buscar pasta ou documento do Drive'), {
      target: { value: 'blueprint' },
    });
    expect(screen.getByText('Nenhum card encontrado')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(within(filterGroup).getByRole('button', { name: 'Todas' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText('Atas das Reuniões Gerais')).toBeInTheDocument();
    expect(screen.getByText('Blueprints dos Squads')).toBeInTheDocument();
  });

  it('cada card deve abrir o link oficial do Drive em nova aba', async () => {
    setupDriveHub(MEMBER_USER);
    renderDriveHub();
    await waitForCards();

    const link = screen.getByRole('link', {
      name: 'Abrir Fluxo de Caixa 2026 no Google Drive (abre em nova aba)',
    });
    expect(link).toHaveAttribute(
      'href',
      'https://drive.google.com/drive/folders/ascii-financeiro-2026',
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('MEMBRO comum não deve ver a opção de adicionar card', async () => {
    setupDriveHub(MEMBER_USER);
    renderDriveHub();
    await waitForCards();

    expect(screen.queryByRole('button', { name: 'Novo card' })).not.toBeInTheDocument();
  });

  it('DIRETOR deve adicionar card via POST /drive-cards e vê-lo na lista sem recarregar a página', async () => {
    const fetchMock = setupDriveHub(DIRECTOR_USER);
    renderDriveHub();
    await waitForCards();

    fireEvent.click(screen.getByRole('button', { name: 'Novo card' }));
    const dialog = screen.getByRole('dialog');

    fireEvent.change(within(dialog).getByLabelText('Título'), {
      target: { value: '  Contratos Comerciais  ' },
    });
    fireEvent.change(within(dialog).getByLabelText('Descrição'), {
      target: { value: 'Propostas e contratos assinados.' },
    });
    fireEvent.change(within(dialog).getByLabelText('Link do Google Drive'), {
      target: { value: 'https://drive.google.com/drive/folders/ascii-contratos' },
    });
    fireEvent.change(within(dialog).getByLabelText('Diretoria'), {
      target: { value: 'COMERCIAL' },
    });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Adicionar card' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Contratos Comerciais')).toBeInTheDocument();

    const postCall = fetchMock.mock.calls.find(
      (call) => String(call[0]).endsWith('/drive-cards') && call[1]?.method === 'POST',
    );
    expect(postCall).toBeDefined();
    const headers = postCall?.[1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer valid-jwt-token');
    expect(JSON.parse(postCall?.[1]?.body as string)).toEqual({
      title: 'Contratos Comerciais',
      description: 'Propostas e contratos assinados.',
      driveUrl: 'https://drive.google.com/drive/folders/ascii-contratos',
      category: 'COMERCIAL',
    });
  });

  it('deve exibir erro ao falhar o carregamento e tentar de novo', async () => {
    setupDriveHub(MEMBER_USER, { failListOnce: true });
    renderDriveHub();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitForCards();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
