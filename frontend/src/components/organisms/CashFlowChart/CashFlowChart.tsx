import { CategoryTotalItem, MonthlyComparisonItem } from '../../../types/finance';
import { formatCurrency } from '../../../utils/currency';

export type CashFlowChartMode = 'monthly' | 'category';

export interface CashFlowChartProps {
  mode: CashFlowChartMode;
  onModeChange: (mode: CashFlowChartMode) => void;
  monthly: MonthlyComparisonItem[];
  byCategory: CategoryTotalItem[];
  highlightedMonth?: number;
}

const MODE_OPTIONS: Array<{ value: CashFlowChartMode; label: string }> = [
  { value: 'monthly', label: 'Comparativo Mensal' },
  { value: 'category', label: 'Visão por Categoria' },
];

const monthFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });

function monthShortName(month: number): string {
  return monthFormatter.format(new Date(Date.UTC(2000, month - 1, 1))).replace('.', '');
}

function percentOf(value: number, max: number): string {
  return `${max > 0 ? (value / max) * 100 : 0}%`;
}

function Legend() {
  return (
    <div className="flex gap-4 text-xs font-medium text-muted">
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-sm bg-brand-green" aria-hidden="true" /> Entradas
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-3 w-3 rounded-sm bg-danger" aria-hidden="true" /> Saídas
      </span>
    </div>
  );
}

function EmptyChart() {
  return (
    <p className="flex h-64 items-center justify-center text-sm text-muted">
      Nenhum lançamento no período selecionado.
    </p>
  );
}

function MonthlyBars({
  items,
  highlightedMonth,
}: {
  items: MonthlyComparisonItem[];
  highlightedMonth?: number;
}) {
  const max = Math.max(0, ...items.flatMap((item) => [item.income, item.expense]));
  if (max === 0) {
    return <EmptyChart />;
  }

  return (
    <ul className="flex h-64 items-end gap-1 sm:gap-2" aria-label="Comparativo mensal">
      {items.map((item) => (
        <li
          key={item.label}
          aria-label={`${monthShortName(item.month)}: entradas ${formatCurrency(item.income)}, saídas ${formatCurrency(item.expense)}`}
          className={`flex h-full flex-1 flex-col items-center gap-1 rounded-md pt-2 transition-colors ${
            item.month === highlightedMonth ? 'bg-blue-50' : ''
          }`}
        >
          <div className="flex w-full flex-1 items-end justify-center gap-0.5">
            <span
              className="w-2/5 max-w-4 rounded-t-sm bg-brand-green transition-all duration-500 ease-out"
              style={{ height: percentOf(item.income, max) }}
              title={`Entradas: ${formatCurrency(item.income)}`}
            />
            <span
              className="w-2/5 max-w-4 rounded-t-sm bg-danger transition-all duration-500 ease-out"
              style={{ height: percentOf(item.expense, max) }}
              title={`Saídas: ${formatCurrency(item.expense)}`}
            />
          </div>
          <span className="text-xs font-semibold uppercase text-muted">
            {monthShortName(item.month)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function CategoryBars({ items }: { items: CategoryTotalItem[] }) {
  const max = Math.max(0, ...items.flatMap((item) => [item.income, item.expense]));
  if (max === 0) {
    return <EmptyChart />;
  }

  return (
    <ul className="max-h-64 space-y-3 overflow-y-auto" aria-label="Visão por categoria">
      {items.map((item) => (
        <li key={item.category} className="space-y-1">
          <div className="flex justify-between gap-2 text-xs font-semibold text-brand-navy">
            <span className="truncate">{item.category}</span>
            <span className="shrink-0 text-muted">{formatCurrency(item.total)}</span>
          </div>
          <div className="space-y-0.5">
            <div
              className="h-2.5 rounded-r-sm bg-brand-green transition-all duration-500 ease-out"
              style={{ width: percentOf(item.income, max) }}
              title={`Entradas: ${formatCurrency(item.income)}`}
            />
            <div
              className="h-2.5 rounded-r-sm bg-danger transition-all duration-500 ease-out"
              style={{ width: percentOf(item.expense, max) }}
              title={`Saídas: ${formatCurrency(item.expense)}`}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function CashFlowChart({
  mode,
  onModeChange,
  monthly,
  byCategory,
  highlightedMonth,
}: CashFlowChartProps) {
  return (
    <section className="rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Modo do gráfico" className="flex rounded-md bg-canvas p-1">
          {MODE_OPTIONS.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={mode === option.value}
              onClick={() => onModeChange(option.value)}
              className={`min-h-10 cursor-pointer rounded-md px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue sm:text-sm ${
                mode === option.value
                  ? 'bg-surface text-brand-blue shadow-card'
                  : 'text-muted hover:text-brand-navy'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <Legend />
      </div>

      {/* Os dois modos ficam empilhados na mesma célula do grid para o crossfade não mudar a altura */}
      <div className="grid">
        <div
          aria-hidden={mode !== 'monthly'}
          className={`col-start-1 row-start-1 transition-opacity duration-300 ${
            mode === 'monthly' ? 'opacity-100' : 'pointer-events-none invisible opacity-0'
          }`}
        >
          <MonthlyBars items={monthly} highlightedMonth={highlightedMonth} />
        </div>
        <div
          aria-hidden={mode !== 'category'}
          className={`col-start-1 row-start-1 transition-opacity duration-300 ${
            mode === 'category' ? 'opacity-100' : 'pointer-events-none invisible opacity-0'
          }`}
        >
          <CategoryBars items={byCategory} />
        </div>
      </div>
    </section>
  );
}
