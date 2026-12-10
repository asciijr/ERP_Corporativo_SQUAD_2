import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../hooks/AuthContext';
import { AuthMeResponse } from '../types/auth';
import { FinanceSummary } from '../types/finance';
import { CashFlowPage } from './CashFlowPage';

const FINANCE_DIRECTOR: AuthMeResponse = {
  id: 'uuid-fin',
  name: 'Diretor Financeiro',
  email: 'financeiro@ascii.org.br',
  roleTitle: 'Diretor Financeiro',
  systemRole: 'DIRETOR',
  department: 'FINANCEIRO',
  avatarUrl: null,
  isPresidencia: false,
  isDirector: true,
  canAccessFinance: true,
  isMember: false,
};

const SUMMARY: FinanceSummary = {
  totalIncome: 1500,
  totalExpense: 250.5,
  balance: 1249.5,
  monthly: [
    { year: 2026, month: 1, label: '2026-01', income: 1500, expense: 250.5, balance: 1249.5 },
    { year: 2026, month: 2, label: '2026-02', income: 0, expense: 0, balance: 0 },
  ],
  byCategory: [{ category: 'Projetos', income: 1500, expense: 0, total: 1500 }],
};

function normalizeSpaces(text: string | null): string {
  return (text ?? '').replace(/\s/g, ' ');
}

function setup() {
  localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, 'valid-jwt-token');
  const fetchMock = vi.fn().mockImplementation(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/auth/me')) {
      return { ok: true, status: 200, json: async () => FINANCE_DIRECTOR };
    }
    if (url.includes('/finance/summary')) {
      return { ok: true, status: 200, json: async () => SUMMARY };
    }
    if (url.endsWith('/finance/transactions')) {
      return { ok: true, status: 201, json: async () => ({}) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  });
  vi.stubGlobal('fetch', fetchMock);

  render(
    <MemoryRouter>
      <AuthProvider>
        <CashFlowPage />
      </AuthProvider>
    </MemoryRouter>,
  );

  return fetchMock;
}

describe('CashFlowPage', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('exibe os 3 indicadores formatados em reais', async () => {
    setup();

    const incomeLabel = await screen.findByText('Total de Entradas');
    expect(normalizeSpaces(incomeLabel.nextElementSibling?.textContent ?? null)).toBe(
      'R$ 1.500,00',
    );
    expect(
      normalizeSpaces(screen.getByText('Total de Saídas').nextElementSibling?.textContent ?? null),
    ).toBe('R$ 250,50');
    expect(
      normalizeSpaces(screen.getByText('Saldo do Mês').nextElementSibling?.textContent ?? null),
    ).toBe('R$ 1.249,50');
  });

  it('alterna entre Comparativo Mensal e Visão por Categoria', async () => {
    setup();

    const monthlyButton = await screen.findByRole('button', { name: 'Comparativo Mensal' });
    const categoryButton = screen.getByRole('button', { name: 'Visão por Categoria' });
    expect(monthlyButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('list', { name: 'Comparativo mensal' })).toBeInTheDocument();

    fireEvent.click(categoryButton);

    expect(categoryButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('list', { name: 'Visão por categoria' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Comparativo mensal' })).not.toBeInTheDocument();
  });

  it('refaz a consulta ao filtrar por mês', async () => {
    const fetchMock = setup();
    await screen.findByText('Total de Entradas');

    fireEvent.change(screen.getByRole('combobox', { name: 'Filtrar por mês' }), {
      target: { value: '3' },
    });

    await waitFor(() => {
      const urls = fetchMock.mock.calls.map(([input]) => String(input));
      expect(urls.some((url) => url.includes('/finance/summary') && url.includes('month=3'))).toBe(
        true,
      );
    });
  });

  it('registra um lançamento pelo modal e recarrega o resumo', async () => {
    const fetchMock = setup();
    await screen.findByText('Total de Entradas');

    fireEvent.click(screen.getByRole('button', { name: 'Novo lançamento' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Tipo' }), {
      target: { value: 'EXPENSE' },
    });
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '99.90' } });
    fireEvent.change(screen.getByLabelText('Categoria'), { target: { value: 'Eventos' } });
    fireEvent.change(screen.getByLabelText('Descrição'), { target: { value: 'Coffee break' } });
    fireEvent.change(screen.getByLabelText('Data'), { target: { value: '2026-12-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar lançamento' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    const postCall = fetchMock.mock.calls.find(
      ([, init]) => (init as RequestInit | undefined)?.method === 'POST',
    );
    expect(JSON.parse((postCall?.[1] as RequestInit).body as string)).toEqual({
      type: 'EXPENSE',
      amount: 99.9,
      category: 'Eventos',
      description: 'Coffee break',
      transactionDate: '2026-12-01',
    });
  });

  it('não envia lançamento com valor inválido', async () => {
    const fetchMock = setup();
    await screen.findByText('Total de Entradas');

    fireEvent.click(screen.getByRole('button', { name: 'Novo lançamento' }));
    fireEvent.change(screen.getByLabelText('Valor (R$)'), { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar lançamento' }));

    expect(await screen.findByText('Informe um valor maior que zero.')).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([, init]) => (init as RequestInit | undefined)?.method === 'POST'),
    ).toBe(false);
  });
});
