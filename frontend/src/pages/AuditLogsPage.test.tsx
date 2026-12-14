import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '../App';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../hooks/AuthContext';
import { AuditLogItem } from '../services/auditService';
import { AuthMeResponse } from '../types/auth';
import { AuditLogsPage } from './AuditLogsPage';

const NOW = Date.now();
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

const DIRECTOR_USER: AuthMeResponse = {
  id: 'dir-1',
  name: 'Mariana Oliveira',
  email: 'projetos@asciiej.com.br',
  roleTitle: 'Diretora de Projetos',
  systemRole: 'DIRETOR',
  department: 'PROJETOS',
  avatarUrl: null,
  isPresidencia: false,
  isDirector: true,
  canAccessFinance: false,
  isMember: false,
};

const PRESIDENCIA_USER: AuthMeResponse = {
  id: 'pres-1',
  name: 'Ana Carolina Souza',
  email: 'presidencia@asciiej.com.br',
  roleTitle: 'Presidente',
  systemRole: 'PRESIDENCIA',
  department: 'PRESIDENCIA',
  avatarUrl: null,
  isPresidencia: true,
  isDirector: true,
  canAccessFinance: true,
  isMember: false,
};

const MEMBER_USER: AuthMeResponse = {
  id: 'mem-1',
  name: 'Lucas Ferreira',
  email: 'lucas@asciiej.com.br',
  roleTitle: 'Trainee',
  systemRole: 'MEMBRO',
  department: 'PROJETOS',
  avatarUrl: null,
  isPresidencia: false,
  isDirector: false,
  canAccessFinance: false,
  isMember: true,
};

const SAMPLE_LOGS: AuditLogItem[] = [
  {
    id: 'log-today-finance',
    timestamp: new Date(NOW - 10 * 60 * 1000).toISOString(),
    authorId: 'pres-1',
    module: 'FINANCE',
    action: 'CREATE_TRANSACTION',
    details: JSON.stringify({ amount: 3000, category: 'Projetos', type: 'INCOME' }),
    author: {
      id: 'pres-1',
      name: 'Ana Carolina Souza',
      email: 'presidencia@asciiej.com.br',
      roleTitle: 'Presidente',
      department: 'PRESIDENCIA',
    },
  },
  {
    id: 'log-3d-drive',
    timestamp: new Date(NOW - 3 * DAY_MS).toISOString(),
    authorId: 'dir-1',
    module: 'DRIVE',
    action: 'DELETE_DRIVE_CARD',
    details: 'Card "Planilha Antiga" removido da categoria GERAL',
    author: {
      id: 'dir-1',
      name: 'Mariana Oliveira',
      email: 'projetos@asciiej.com.br',
      roleTitle: 'Diretora de Projetos',
      department: 'PROJETOS',
    },
  },
  {
    id: 'log-20d-members',
    timestamp: new Date(NOW - 20 * DAY_MS).toISOString(),
    authorId: 'dir-2',
    module: 'MEMBERS',
    action: 'UPDATE_MEMBER',
    details: 'Atribuições de gabriel@asciiej.com.br atualizadas',
    author: {
      id: 'dir-2',
      name: 'Bruno Lima',
      email: 'financeiro@asciiej.com.br',
      roleTitle: 'Diretor Financeiro',
      department: 'FINANCEIRO',
    },
  },
  {
    id: 'log-45d-auth',
    timestamp: new Date(NOW - 45 * DAY_MS).toISOString(),
    authorId: 'sys-1',
    module: 'AUTH',
    action: 'REGISTER_MEMBER',
    details: null,
    author: null,
  },
];

interface SetupOptions {
  logs?: AuditLogItem[];
  failStatus?: number;
  failOnce?: boolean;
  delayLogs?: boolean;
}

function setupAuditFetch(currentUser: AuthMeResponse, options: SetupOptions = {}) {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'valid-jwt-token');
  const sourceLogs = options.logs ?? SAMPLE_LOGS;
  let remainingFailures = options.failOnce ? 1 : options.failStatus ? 99 : 0;

  let resolveDelayed: (() => void) | null = null;

  const fetchMock = vi
    .fn()
    .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/auth/me') && method === 'GET') {
        return { ok: true, status: 200, json: async () => currentUser };
      }

      if (url.includes('/audit-logs') && method === 'GET') {
        if (options.delayLogs) {
          await new Promise<void>((resolve) => {
            resolveDelayed = resolve;
          });
        }

        if (remainingFailures > 0) {
          remainingFailures -= 1;
          const status = options.failStatus ?? 500;
          return {
            ok: false,
            status,
            json: async () => ({
              statusCode: status,
              message:
                status === 403
                  ? 'Acesso negado: permissão restrita à Presidência e Diretoria.'
                  : 'Internal server error',
            }),
          };
        }

        const parsedUrl = new URL(url);
        const moduleParam = parsedUrl.searchParams.get('module');
        const filtered = moduleParam
          ? sourceLogs.filter((item) => item.module.toUpperCase() === moduleParam.toUpperCase())
          : sourceLogs;

        return { ok: true, status: 200, json: async () => filtered };
      }

      return { ok: true, status: 200, json: async () => [] };
    });

  vi.stubGlobal('fetch', fetchMock);
  return {
    fetchMock,
    releaseDelayed: () => resolveDelayed?.(),
  };
}

function renderAuditPage() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <AuditLogsPage />
      </AuthProvider>
    </MemoryRouter>,
  );
}

async function waitForTable() {
  return screen.findByRole('table', { name: 'Logs de auditoria do sistema' });
}

describe('AuditLogsPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  it('renderiza tabela somente leitura com Data/Hora, Autor, Módulo, Ação e Detalhes sem botões de editar ou excluir', async () => {
    const { fetchMock } = setupAuditFetch(DIRECTOR_USER);
    renderAuditPage();

    const table = await waitForTable();
    expect(screen.getByRole('heading', { name: /Logs de Auditoria/i })).toBeInTheDocument();
    expect(screen.getByText('Somente leitura • Trilha imutável')).toBeInTheDocument();

    expect(within(table).getByText('Ana Carolina Souza')).toBeInTheDocument();
    expect(within(table).getByText('Mariana Oliveira')).toBeInTheDocument();
    expect(within(table).getByText('Financeiro')).toBeInTheDocument();
    expect(within(table).getByText('CREATE_TRANSACTION')).toBeInTheDocument();
    expect(within(table).getByText('DELETE_DRIVE_CARD')).toBeInTheDocument();

    // Logs de auditoria são append-only: nunca exibir botões de edição ou exclusão
    expect(screen.queryByRole('button', { name: /editar/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /excluir|remover|deletar/i }),
    ).not.toBeInTheDocument();

    const auditCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/audit-logs'));
    expect(auditCall).toBeDefined();
    expect(String(auditCall?.[0])).not.toContain('/api/');
  });

  it('dispara GET /audit-logs?module=... ao alterar o filtro de módulo', async () => {
    const { fetchMock } = setupAuditFetch(PRESIDENCIA_USER);
    renderAuditPage();
    await waitForTable();

    fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar por módulo' }), {
      target: { value: 'FINANCE' },
    });

    await waitFor(() => {
      const urls = fetchMock.mock.calls.map(([input]) => String(input));
      expect(urls.some((url) => url.includes('/audit-logs?module=FINANCE'))).toBe(true);
    });

    const table = await waitForTable();
    expect(within(table).getByText('CREATE_TRANSACTION')).toBeInTheDocument();
    expect(within(table).queryByText('DELETE_DRIVE_CARD')).not.toBeInTheDocument();
  });

  it('filtra pela SearchBar e restaura a listagem ao clicar em Limpar filtros', async () => {
    setupAuditFetch(DIRECTOR_USER);
    renderAuditPage();
    const table = await waitForTable();

    const searchInput = screen.getByLabelText('Buscar logs de auditoria');
    fireEvent.change(searchInput, { target: { value: 'Planilha Antiga' } });

    expect(within(table).getByText('Mariana Oliveira')).toBeInTheDocument();
    expect(within(table).queryByText('Ana Carolina Souza')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));

    expect(within(table).getByText('Ana Carolina Souza')).toBeInTheDocument();
    expect(within(table).getByText('Mariana Oliveira')).toBeInTheDocument();
  });

  it('filtra corretamente por período (Hoje, Últimos 7 dias, Últimos 30 dias)', async () => {
    setupAuditFetch(DIRECTOR_USER);
    renderAuditPage();
    const table = await waitForTable();

    const periodSelect = screen.getByRole('combobox', { name: 'Filtrar por período' });

    fireEvent.change(periodSelect, { target: { value: 'today' } });
    expect(within(table).getByText('CREATE_TRANSACTION')).toBeInTheDocument();
    expect(within(table).queryByText('DELETE_DRIVE_CARD')).not.toBeInTheDocument();
    expect(within(table).queryByText('UPDATE_MEMBER')).not.toBeInTheDocument();

    fireEvent.change(periodSelect, { target: { value: '7d' } });
    expect(within(table).getByText('CREATE_TRANSACTION')).toBeInTheDocument();
    expect(within(table).getByText('DELETE_DRIVE_CARD')).toBeInTheDocument();
    expect(within(table).queryByText('UPDATE_MEMBER')).not.toBeInTheDocument();

    fireEvent.change(periodSelect, { target: { value: '30d' } });
    expect(within(table).getByText('UPDATE_MEMBER')).toBeInTheDocument();
    expect(within(table).queryByText('REGISTER_MEMBER')).not.toBeInTheDocument();
  });

  it('abre o AuditLogDetailModal por clique e por teclado, exibe JSON formatado, copia detalhes e fecha com Esc', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    setupAuditFetch(PRESIDENCIA_USER);
    renderAuditPage();
    const table = await waitForTable();

    const firstRow = within(table).getByText('CREATE_TRANSACTION').closest('tr');
    expect(firstRow).not.toBeNull();
    fireEvent.keyDown(firstRow as HTMLElement, { key: 'Enter' });

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText('Detalhes do log de auditoria')).toBeInTheDocument();
    expect(within(dialog).getByText('log-today-finance')).toBeInTheDocument();
    expect(within(dialog).getByText(/"amount": 3000/)).toBeInTheDocument();
    expect(within(dialog).getByText('presidencia@asciiej.com.br')).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Copiar detalhes' }));
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
      expect(within(dialog).getByRole('button', { name: 'Copiado!' })).toBeInTheDocument();
    });

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('exibe skeleton durante loading, estado vazio e estado de erro com retry', async () => {
    const delayed = setupAuditFetch(DIRECTOR_USER, { delayLogs: true });
    const { unmount } = renderAuditPage();

    expect(
      await screen.findByRole('status', { name: 'Carregando logs de auditoria' }),
    ).toBeInTheDocument();
    delayed.releaseDelayed();
    await waitForTable();
    unmount();

    // Estado vazio sem logs
    setupAuditFetch(DIRECTOR_USER, { logs: [] });
    const emptyView = renderAuditPage();
    expect(await screen.findByText('Nenhum log de auditoria registrado ainda')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exportar CSV' })).toBeDisabled();
    emptyView.unmount();

    // Estado de erro com retry funcionando
    setupAuditFetch(DIRECTOR_USER, { failStatus: 403, failOnce: true });
    renderAuditPage();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/permissão restrita à Presidência e Diretoria/i);

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitForTable();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('pagina client-side com 15 registros por página e navega entre páginas', async () => {
    const manyLogs: AuditLogItem[] = Array.from({ length: 18 }, (_, index) => ({
      id: `log-${index + 1}`,
      timestamp: new Date(NOW - index * HOUR_MS).toISOString(),
      authorId: 'pres-1',
      module: 'MEMBERS',
      action: 'UPDATE_MEMBER',
      details: `Alteração número ${index + 1}`,
      author: {
        id: 'pres-1',
        name: 'Ana Carolina Souza',
        email: 'presidencia@asciiej.com.br',
        roleTitle: 'Presidente',
      },
    }));

    setupAuditFetch(PRESIDENCIA_USER, { logs: manyLogs });
    renderAuditPage();
    const table = await waitForTable();

    expect(screen.getByText('Mostrando 1–15 de 18 registros')).toBeInTheDocument();
    expect(within(table).getByText('Alteração número 1')).toBeInTheDocument();
    expect(within(table).queryByText('Alteração número 16')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Próxima' }));
    expect(screen.getByText('Mostrando 16–18 de 18 registros')).toBeInTheDocument();
    expect(within(table).getByText('Alteração número 16')).toBeInTheDocument();
  });

  it('redireciona MEMBRO para /membros ao tentar acessar /auditoria diretamente e permite DIRETOR', async () => {
    setupAuditFetch(MEMBER_USER);
    const memberRender = render(
      <MemoryRouter initialEntries={['/auditoria']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /DIRETÓRIO DE MEMBROS/i })).toBeInTheDocument();
    });
    expect(screen.queryByRole('link', { name: 'Logs de Auditoria' })).not.toBeInTheDocument();
    memberRender.unmount();

    setupAuditFetch(DIRECTOR_USER);
    render(
      <MemoryRouter initialEntries={['/auditoria']}>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </MemoryRouter>,
    );

    await waitForTable();
    expect(screen.getByRole('link', { name: 'Logs de Auditoria' })).toBeInTheDocument();
  });
});
