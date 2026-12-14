import { ApiErrorEnvelope } from '../types/auth';
import { CreateTransactionPayload, FinanceSummary, FinanceSummaryQuery } from '../types/finance';

const getApiBaseUrl = (): string => {
  return import.meta.env.VITE_API_URL || 'http://localhost:3000';
};

async function extractErrorMessage(response: Response, fallbackMessage: string): Promise<string> {
  try {
    const body = (await response.json()) as ApiErrorEnvelope;
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message.join(' ');
    }
    if (typeof body.message === 'string' && body.message.trim().length > 0) {
      return body.message;
    }
  } catch {
    // Usa mensagem de fallback
  }

  if (response.status === 403) {
    return 'Você não possui permissão para acessar o módulo financeiro.';
  }

  return fallbackMessage;
}

const toNumber = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) ? value : 0;

export function normalizeSummary(raw: Partial<FinanceSummary>): FinanceSummary {
  return {
    totalIncome: toNumber(raw.totalIncome),
    totalExpense: toNumber(raw.totalExpense),
    balance: toNumber(raw.balance),
    monthly: Array.isArray(raw.monthly) ? raw.monthly : [],
    byCategory: Array.isArray(raw.byCategory) ? raw.byCategory : [],
  };
}

export const financeService = {
  async getSummary(token: string, query: FinanceSummaryQuery): Promise<FinanceSummary> {
    const params = new URLSearchParams({ year: String(query.year) });
    if (query.month !== undefined) {
      params.set('month', String(query.month));
    }

    let response: Response;
    try {
      response = await fetch(`${getApiBaseUrl()}/finance/summary?${params.toString()}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      throw new Error('Não foi possível carregar o resumo financeiro.');
    }

    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao carregar o fluxo de caixa.'));
    }

    return normalizeSummary((await response.json()) as Partial<FinanceSummary>);
  },

  async createTransaction(token: string, payload: CreateTransactionPayload): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${getApiBaseUrl()}/finance/transactions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new Error('Não foi possível registrar o lançamento.');
    }

    if (!response.ok) {
      throw new Error(await extractErrorMessage(response, 'Falha ao registrar o lançamento.'));
    }
  },
};
