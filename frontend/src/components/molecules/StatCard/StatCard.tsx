export type StatCardTone = 'income' | 'expense' | 'neutral';

export interface StatCardProps {
  label: string;
  value: string;
  tone?: StatCardTone;
}

const TONE_CLASSES: Record<StatCardTone, string> = {
  income: 'border-l-brand-green',
  expense: 'border-l-danger',
  neutral: 'border-l-brand-blue',
};

export function StatCard({ label, value, tone = 'neutral' }: StatCardProps) {
  return (
    <div
      className={`rounded-lg border border-l-4 border-border bg-surface p-4 shadow-card ${TONE_CLASSES[tone]}`}
    >
      <p className="text-xs font-semibold uppercase text-muted">{label}</p>
      <p className="mt-1 text-2xl font-extrabold text-brand-navy">{value}</p>
    </div>
  );
}
