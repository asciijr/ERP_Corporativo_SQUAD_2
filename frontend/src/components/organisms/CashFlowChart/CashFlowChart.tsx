import { useState } from 'react';
import { CategoryTotalItem, MonthlyComparisonItem } from '../../../types/finance';
import { formatCurrency } from '../../../utils/currency';

export type CashFlowChartMode = 'monthly' | 'category';

export interface CashFlowChartProps {
  mode: CashFlowChartMode;
  onModeChange: (mode: CashFlowChartMode) => void;
  monthly: MonthlyComparisonItem[];
  byCategory: CategoryTotalItem[];
  highlightedMonth?: number;
  /** Quando informado, permite selecionar um mês direto no gráfico (ou limpar clicando no ativo). */
  onSelectMonth?: (month: number | undefined) => void;
}

const MODE_OPTIONS: Array<{ value: CashFlowChartMode; label: string }> = [
  { value: 'monthly', label: 'Comparativo Mensal' },
  { value: 'category', label: 'Visão por Categoria' },
];

const monthShortFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });
const monthLongFormatter = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' });

function monthShortName(month: number): string {
  return monthShortFormatter.format(new Date(Date.UTC(2000, month - 1, 1))).replace('.', '');
}

function monthFullName(month: number): string {
  const formatted = monthLongFormatter.format(new Date(Date.UTC(2000, month - 1, 1)));
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function percentOf(value: number, max: number): string {
  return `${max > 0 ? (value / max) * 100 : 0}%`;
}

function tooltipAlignmentClass(index: number, total: number): string {
  if (index <= 1) {
    return 'left-0';
  }
  if (index >= total - 2) {
    return 'right-0';
  }
  return 'left-1/2 -translate-x-1/2';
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

function MonthTooltip({
  item,
  isSelected,
  isInteractive,
  alignmentClass,
}: {
  item: MonthlyComparisonItem;
  isSelected: boolean;
  isInteractive: boolean;
  alignmentClass: string;
}) {
  return (
    <div
      role="tooltip"
      className={`pointer-events-none absolute bottom-full z-20 mb-2 w-52 rounded-lg border border-border bg-surface p-3 text-left shadow-card ${alignmentClass}`}
    >
      <p className="text-xs font-extrabold uppercase text-brand-blue">
        {monthFullName(item.month)} {item.year}
      </p>
      <dl className="mt-2 space-y-1 text-xs">
        <div className="flex items-center justify-between gap-2">
          <dt className="flex items-center gap-1.5 text-muted">
            <span className="h-2 w-2 rounded-full bg-brand-green" aria-hidden="true" />
            Entradas
          </dt>
          <dd className="font-semibold text-brand-navy">{formatCurrency(item.income)}</dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="flex items-center gap-1.5 text-muted">
            <span className="h-2 w-2 rounded-full bg-danger" aria-hidden="true" />
            Saídas
          </dt>
          <dd className="font-semibold text-brand-navy">{formatCurrency(item.expense)}</dd>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border pt-1">
          <dt className="font-medium text-muted">Saldo</dt>
          <dd className={`font-bold ${item.balance < 0 ? 'text-danger' : 'text-brand-navy'}`}>
            {formatCurrency(item.balance)}
          </dd>
        </div>
      </dl>
      {isInteractive && (
        <p
          className={`mt-2 border-t border-border pt-1.5 text-xs font-semibold ${
            isSelected ? 'text-muted' : 'text-brand-blue'
          }`}
        >
          {isSelected
            ? 'Mês filtrado • Clique para ver o ano inteiro'
            : 'Clique para filtrar por este mês'}
        </p>
      )}
    </div>
  );
}

function MonthlyBars({
  items,
  highlightedMonth,
  onSelectMonth,
  isVisible,
}: {
  items: MonthlyComparisonItem[];
  highlightedMonth?: number;
  onSelectMonth?: (month: number | undefined) => void;
  isVisible: boolean;
}) {
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);

  const max = Math.max(0, ...items.flatMap((item) => [item.income, item.expense]));
  if (max === 0) {
    return <EmptyChart />;
  }

  const isInteractive = Boolean(onSelectMonth);

  const handleMonthClick = (month: number) => {
    if (!onSelectMonth) {
      return;
    }
    onSelectMonth(month === highlightedMonth ? undefined : month);
  };

  return (
    <ul
      className="flex h-64 items-end gap-1 sm:gap-2"
      aria-label="Comparativo mensal"
      onMouseLeave={() => setHoveredMonth(null)}
    >
      {items.map((item, index) => {
        const isSelected = item.month === highlightedMonth;
        const isHovered = item.month === hoveredMonth;
        const fullName = monthFullName(item.month);
        const summaryLabel = `${monthShortName(item.month)}: entradas ${formatCurrency(item.income)}, saídas ${formatCurrency(item.expense)}`;

        const barVisual = (
          <>
            <div className="flex w-full flex-1 items-end justify-center gap-0.5">
              <span
                className={`w-2/5 max-w-4 rounded-t-sm bg-brand-green transition-all duration-300 ease-out ${
                  isHovered ? 'brightness-95' : ''
                }`}
                style={{ height: percentOf(item.income, max) }}
              />
              <span
                className={`w-2/5 max-w-4 rounded-t-sm bg-danger transition-all duration-300 ease-out ${
                  isHovered ? 'brightness-95' : ''
                }`}
                style={{ height: percentOf(item.expense, max) }}
              />
            </div>
            <span
              className={`text-xs uppercase transition-colors ${
                isSelected || isHovered ? 'font-bold text-brand-blue' : 'font-semibold text-muted'
              }`}
            >
              {monthShortName(item.month)}
            </span>
          </>
        );

        return (
          <li
            key={item.label}
            aria-label={summaryLabel}
            onMouseEnter={() => setHoveredMonth(item.month)}
            className="relative flex h-full flex-1"
          >
            {isHovered && (
              <MonthTooltip
                item={item}
                isSelected={isSelected}
                isInteractive={isInteractive}
                alignmentClass={tooltipAlignmentClass(index, items.length)}
              />
            )}

            {isInteractive ? (
              <button
                type="button"
                tabIndex={isVisible ? 0 : -1}
                aria-pressed={isSelected}
                aria-label={
                  isSelected
                    ? `${fullName} selecionado — clique para ver o ano inteiro`
                    : `Filtrar por ${fullName}`
                }
                onClick={() => handleMonthClick(item.month)}
                onFocus={() => setHoveredMonth(item.month)}
                onBlur={() =>
                  setHoveredMonth((current) => (current === item.month ? null : current))
                }
                className={`flex h-full w-full cursor-pointer flex-col items-center gap-1 rounded-md pt-2 pb-1 transition-all duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue ${
                  isSelected
                    ? 'bg-blue-50 ring-1 ring-blue-200 hover:bg-blue-100'
                    : 'hover:bg-blue-50'
                }`}
              >
                {barVisual}
              </button>
            ) : (
              <div
                className={`flex h-full w-full flex-col items-center gap-1 rounded-md pt-2 pb-1 transition-colors ${
                  isSelected ? 'bg-blue-50 ring-1 ring-blue-200' : ''
                }`}
              >
                {barVisual}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function CategoryBars({ items }: { items: CategoryTotalItem[] }) {
  const max = Math.max(0, ...items.flatMap((item) => [item.income, item.expense]));
  if (max === 0) {
    return <EmptyChart />;
  }

  return (
    <ul className="max-h-64 space-y-2 overflow-y-auto" aria-label="Visão por categoria">
      {items.map((item) => (
        <li
          key={item.category}
          className="space-y-1 rounded-md px-2 py-1.5 transition-colors hover:bg-blue-50"
        >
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
  onSelectMonth,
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
        <div className="flex flex-wrap items-center gap-4">
          {mode === 'monthly' && onSelectMonth && (
            <span className="text-xs font-medium text-muted">Clique em um mês para filtrar</span>
          )}
          <Legend />
        </div>
      </div>

      {/* Os dois modos ficam empilhados na mesma célula do grid para o crossfade não mudar a altura */}
      <div className="grid">
        <div
          aria-hidden={mode !== 'monthly'}
          className={`col-start-1 row-start-1 transition-opacity duration-300 ${
            mode === 'monthly' ? 'opacity-100' : 'pointer-events-none invisible opacity-0'
          }`}
        >
          <MonthlyBars
            items={monthly}
            highlightedMonth={highlightedMonth}
            onSelectMonth={onSelectMonth}
            isVisible={mode === 'monthly'}
          />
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
