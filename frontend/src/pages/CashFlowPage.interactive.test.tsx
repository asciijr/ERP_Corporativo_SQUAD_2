import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_TOKEN_STORAGE_KEY, AuthProvider } from '../hooks/AuthContext';
import { AuthMeResponse } from '../types/auth';
import { FinanceSummary } from '../types/finance';
import { CashFlowPage } from './CashFlowPage';

const FINANCE_DIRECTOR: AuthMeResponse = {
  id: 'uuid-fin',
  name: 'Diretoria Financeira',
  email: 'financeiro@asciiej.com.br',
  roleTitle: 'Diretor',
  systemRole: 'DIRETOR',
  department: 'FINANCEIRO',
  avatarUrl: null,
  isPresidencia: false,
  isDirector: true,
  canAccessFinance: true,
  isMember: false,
};

const MONTHLY_ITEMS = [
  { year: 2026, month: 11, label: '2026-11', income: 8500, expense: 320, balance: 8180 },
  { year: 2026, month: 12, label: '2026-12', income: 3000, expense: 0, balance: 3000 },
];

const NOVEMBER_SUMMARY: FinanceSummary = {
  totalIncome: 8500,
  totalExpense: 320,
  balance: 8180,
  monthly: MONTHLY_ITEMS,
  byCategory: [{ category: 'Projetos', income: 8500, expense: 320, total: 8180 }],
};

const DECEMBER_SUMMARY: FinanceSummary = {
  totalIncome: 3000,
  totalExpense: 0,
  balance: 3000,
  monthly: MONTHLY_ITEMS,
  byCategory: [{ category: 'Projetos', income: 3000, expense: 0, total: 3000 }],
};

const YEAR_SUMMARY: FinanceSummary = {
  totalIncome: 11500,
  totalExpense: 320,
  balance: 11180,
  monthly: MONTHLY_ITEMS,
  byCategory: [{ category: 'Projetos', income: 11500, expense: 320, total: 11180 }],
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
      if (url.includes('month=11')) {
        return { ok: true, status: 200, json: async () => NOVEMBER_SUMMARY };
      }
      if (url.includes('month=12')) {
        return { ok: true, status: 200, json: async () => DECEMBER_SUMMARY };
      }
      return { ok: true, status: 200, json: async () => YEAR_SUMMARY };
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

describe('CashFlowPage: filtro interativo pelo gráfico', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('filtra imediatamente ao clicar em um mês no gráfico e volta ao ano inteiro ao clicar no mesmo mês', async () => {
    const fetchMock = setup();

    const novemberButton = await screen.findByRole('button', { name: 'Filtrar por Novembro' });
    fireEvent.mouseEnter(novemberButton);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Clique para filtrar por este mês');

    fireEvent.click(novemberButton);

    await waitFor(() => {
      const monthSelect = screen.getByRole('combobox', { name: 'Filtrar por mês' });
      expect(monthSelect).toHaveValue('11');
      const incomeLabel = screen.getByText('Total de Entradas');
      expect(normalizeSpaces(incomeLabel.nextElementSibling?.textContent ?? null)).toBe(
        'R$ 8.500,00',
      );
    });

    const summaryUrls = fetchMock.mock.calls
      .map(([input]) => String(input))
      .filter((url) => url.includes('/finance/summary'));
    expect(summaryUrls.some((url) => url.includes('month=11'))).toBe(true);

    const activeNovemberButton = screen.getByRole('button', {
      name: 'Novembro selecionado — clique para ver o ano inteiro',
    });
    fireEvent.click(activeNovemberButton);

    await waitFor(() => {
      expect(screen.getByRole('combobox', { name: 'Filtrar por mês' })).toHaveValue('');
      const balanceLabel = screen.getByText('Saldo do Ano');
      expect(normalizeSpaces(balanceLabel.nextElementSibling?.textContent ?? null)).toBe(
        'R$ 11.180,00',
      );
    });
  });
});
