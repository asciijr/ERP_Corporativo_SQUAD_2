import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CategoryTotalItem, MonthlyComparisonItem } from '../../../types/finance';
import { CashFlowChart } from './CashFlowChart';

const MONTHLY: MonthlyComparisonItem[] = [
  { year: 2026, month: 1, label: '2026-01', income: 0, expense: 0, balance: 0 },
  { year: 2026, month: 11, label: '2026-11', income: 8500, expense: 320, balance: 8180 },
  { year: 2026, month: 12, label: '2026-12', income: 3000, expense: 0, balance: 3000 },
];

const BY_CATEGORY: CategoryTotalItem[] = [
  { category: 'Projetos', income: 3000, expense: 0, total: 3000 },
];

function normalizeSpaces(text: string | null): string {
  return (text ?? '').replace(/\s/g, ' ');
}

describe('CashFlowChart', () => {
  it('exibe tooltip dinâmico ao passar o pointer sobre um mês e oculta ao sair', () => {
    render(
      <CashFlowChart
        mode="monthly"
        onModeChange={vi.fn()}
        monthly={MONTHLY}
        byCategory={BY_CATEGORY}
        highlightedMonth={12}
        onSelectMonth={vi.fn()}
      />,
    );

    const novemberButton = screen.getByRole('button', { name: 'Filtrar por Novembro' });
    fireEvent.mouseEnter(novemberButton);

    const tooltip = screen.getByRole('tooltip');
    expect(tooltip).toHaveTextContent('Novembro 2026');
    expect(normalizeSpaces(tooltip.textContent)).toContain('R$ 8.500,00');
    expect(normalizeSpaces(tooltip.textContent)).toContain('R$ 320,00');
    expect(normalizeSpaces(tooltip.textContent)).toContain('R$ 8.180,00');
    expect(tooltip).toHaveTextContent('Clique para filtrar por este mês');

    fireEvent.mouseLeave(screen.getByRole('list', { name: 'Comparativo mensal' }));
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('chama onSelectMonth com o mês clicado e limpa ao clicar no mês já filtrado', () => {
    const onSelectMonth = vi.fn();
    render(
      <CashFlowChart
        mode="monthly"
        onModeChange={vi.fn()}
        monthly={MONTHLY}
        byCategory={BY_CATEGORY}
        highlightedMonth={12}
        onSelectMonth={onSelectMonth}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Filtrar por Novembro' }));
    expect(onSelectMonth).toHaveBeenCalledWith(11);

    const decemberButton = screen.getByRole('button', {
      name: 'Dezembro selecionado — clique para ver o ano inteiro',
    });
    expect(decemberButton).toHaveAttribute('aria-pressed', 'true');

    fireEvent.mouseEnter(decemberButton);
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Mês filtrado • Clique para ver o ano inteiro',
    );

    fireEvent.click(decemberButton);
    expect(onSelectMonth).toHaveBeenCalledWith(undefined);
  });

  it('não renderiza botões de filtro por mês quando onSelectMonth não é informado', () => {
    render(
      <CashFlowChart
        mode="monthly"
        onModeChange={vi.fn()}
        monthly={MONTHLY}
        byCategory={BY_CATEGORY}
        highlightedMonth={12}
      />,
    );

    expect(screen.queryByRole('button', { name: /Filtrar por/ })).not.toBeInTheDocument();
  });
});
