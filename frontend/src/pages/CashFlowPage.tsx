import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '../components/atoms/Button';
import { Select } from '../components/atoms/Select';
import { StatCard } from '../components/molecules/StatCard';
import { CashFlowChart, CashFlowChartMode } from '../components/organisms/CashFlowChart';
import { TransactionFormModal } from '../components/organisms/TransactionFormModal';
import { useAuth } from '../hooks/AuthContext';
import { financeService } from '../services/financeService';
import { CreateTransactionPayload, FinanceSummary } from '../types/finance';
import { formatCurrency } from '../utils/currency';

const WHOLE_YEAR = '';

const monthNameFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });

const MONTH_OPTIONS = [
  { value: WHOLE_YEAR, label: 'Ano inteiro' },
  ...Array.from({ length: 12 }, (_, index) => {
    const name = monthNameFormatter.format(new Date(Date.UTC(2000, index, 1)));
    return { value: String(index + 1), label: name.charAt(0).toUpperCase() + name.slice(1) };
  }),
];

function buildYearOptions(currentYear: number) {
  return Array.from({ length: 5 }, (_, index) => {
    const year = String(currentYear - index);
    return { value: year, label: year };
  });
}

export function CashFlowPage() {
  const { token } = useAuth();
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<string>(String(now.getMonth() + 1));
  const [chartMode, setChartMode] = useState<CashFlowChartMode>('monthly');

  const [periodSummary, setPeriodSummary] = useState<FinanceSummary | null>(null);
  const [yearSummary, setYearSummary] = useState<FinanceSummary | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);

  const selectedMonth = month === WHOLE_YEAR ? undefined : Number(month);
  const latestRequestRef = useRef(0);

  const loadSummary = useCallback(async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    // Descarta respostas de filtros antigos quando o usuário troca mês/ano antes da resposta chegar
    const requestId = ++latestRequestRef.current;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      // Comparativo mensal sempre mostra o ano todo; cards e categorias seguem o mês filtrado
      const [period, wholeYear] = await Promise.all([
        financeService.getSummary(token, { year, month: selectedMonth }),
        selectedMonth === undefined ? null : financeService.getSummary(token, { year }),
      ]);
      if (requestId !== latestRequestRef.current) return;
      setPeriodSummary(period);
      setYearSummary(wholeYear ?? period);
    } catch (error) {
      if (requestId !== latestRequestRef.current) return;
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Não foi possível carregar o fluxo de caixa.',
      );
    } finally {
      if (requestId === latestRequestRef.current) setIsLoading(false);
    }
  }, [token, year, selectedMonth]);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const handleCreateTransaction = async (payload: CreateTransactionPayload) => {
    if (!token) {
      return;
    }

    setIsSaving(true);
    setSaveErrorMessage(null);
    try {
      await financeService.createTransaction(token, payload);
      setIsModalOpen(false);
      await loadSummary();
    } catch (error) {
      setSaveErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Não foi possível registrar o lançamento.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const balanceLabel = selectedMonth === undefined ? 'Saldo do Ano' : 'Saldo do Mês';

  const handleSelectMonthFromChart = (clickedMonth: number | undefined) => {
    setMonth(clickedMonth === undefined ? WHOLE_YEAR : String(clickedMonth));
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase text-brand-blue">
            Fluxo de Caixa
          </h1>
          <p className="mt-1 text-sm font-medium text-muted">
            Controle financeiro restrito à Presidência e Diretoria Financeira
          </p>
        </div>
        <Button
          variant="accent"
          onClick={() => {
            setSaveErrorMessage(null);
            setIsModalOpen(true);
          }}
        >
          Novo lançamento
        </Button>
      </header>

      <div className="flex flex-wrap gap-3">
        <Select
          aria-label="Filtrar por mês"
          className="sm:w-48"
          value={month}
          options={MONTH_OPTIONS}
          onChange={(event) => setMonth(event.target.value)}
        />
        <Select
          aria-label="Filtrar por ano"
          className="sm:w-32"
          value={String(year)}
          options={buildYearOptions(now.getFullYear())}
          onChange={(event) => setYear(Number(event.target.value))}
        />
      </div>

      {errorMessage ? (
        <section
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger bg-danger-100 p-4 text-sm font-medium text-danger"
        >
          <span>{errorMessage}</span>
          <Button variant="secondary" size="sm" onClick={() => void loadSummary()}>
            Tentar novamente
          </Button>
        </section>
      ) : isLoading && !periodSummary ? (
        <p role="status" aria-live="polite" className="text-sm font-semibold text-muted">
          Carregando fluxo de caixa...
        </p>
      ) : (
        periodSummary &&
        yearSummary && (
          <div aria-busy={isLoading} className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                label="Total de Entradas"
                value={formatCurrency(periodSummary.totalIncome)}
                tone="income"
              />
              <StatCard
                label="Total de Saídas"
                value={formatCurrency(periodSummary.totalExpense)}
                tone="expense"
              />
              <StatCard label={balanceLabel} value={formatCurrency(periodSummary.balance)} />
            </div>

            <CashFlowChart
              mode={chartMode}
              onModeChange={setChartMode}
              monthly={yearSummary.monthly}
              byCategory={periodSummary.byCategory}
              highlightedMonth={selectedMonth}
              onSelectMonth={handleSelectMonthFromChart}
            />
          </div>
        )
      )}

      <TransactionFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={(payload) => void handleCreateTransaction(payload)}
        isSubmitting={isSaving}
        errorMessage={saveErrorMessage}
      />
    </div>
  );
}
