export type TransactionType = 'INCOME' | 'EXPENSE';

export interface MonthlyComparisonItem {
  year: number;
  month: number;
  label: string;
  income: number;
  expense: number;
  balance: number;
}

export interface CategoryTotalItem {
  category: string;
  income: number;
  expense: number;
  total: number;
}

export interface FinanceSummary {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  monthly: MonthlyComparisonItem[];
  byCategory: CategoryTotalItem[];
}

export interface FinanceSummaryQuery {
  year: number;
  month?: number;
}

export interface CreateTransactionPayload {
  type: TransactionType;
  amount: number;
  category: string;
  description: string;
  transactionDate: string;
}
