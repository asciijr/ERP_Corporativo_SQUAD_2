import { FormEvent, useEffect, useId, useState } from 'react';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';
import { FormField } from '../../molecules/FormField';
import { CreateTransactionPayload, TransactionType } from '../../../types/finance';
import { Modal } from '../Modal';

export interface TransactionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: CreateTransactionPayload) => void;
  isSubmitting?: boolean;
  errorMessage?: string | null;
}

interface FormErrors {
  amount?: string;
  category?: string;
  description?: string;
  transactionDate?: string;
}

const TYPE_OPTIONS = [
  { value: 'INCOME', label: 'Entrada' },
  { value: 'EXPENSE', label: 'Saída' },
];

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export function TransactionFormModal({
  isOpen,
  onClose,
  onSubmit,
  isSubmitting = false,
  errorMessage,
}: TransactionFormModalProps) {
  const formId = useId();
  const typeId = useId();
  const [type, setType] = useState<TransactionType>('INCOME');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(todayIso);
  const [errors, setErrors] = useState<FormErrors>({});

  useEffect(() => {
    if (isOpen) {
      setType('INCOME');
      setAmount('');
      setCategory('');
      setDescription('');
      setTransactionDate(todayIso());
      setErrors({});
    }
  }, [isOpen]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsedAmount = Number(amount.replace(',', '.'));
    const nextErrors: FormErrors = {};
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      nextErrors.amount = 'Informe um valor maior que zero.';
    } else if (!/^\d+([.,]\d{1,2})?$/.test(amount.trim())) {
      nextErrors.amount = 'Use no máximo 2 casas decimais.';
    }
    if (!category.trim()) nextErrors.category = 'Informe a categoria.';
    if (!description.trim()) nextErrors.description = 'Informe a descrição.';
    if (!transactionDate) nextErrors.transactionDate = 'Informe a data.';

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    onSubmit({
      type,
      amount: parsedAmount,
      category: category.trim(),
      description: description.trim(),
      transactionDate,
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Novo lançamento"
      subtitle="Registre uma entrada ou saída no fluxo de caixa"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={isSubmitting}>
            Salvar lançamento
          </Button>
        </>
      }
    >
      <form id={formId} noValidate onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={typeId} className="text-sm font-medium text-brand-navy">
            Tipo
          </label>
          <Select
            id={typeId}
            value={type}
            options={TYPE_OPTIONS}
            onChange={(event) => setType(event.target.value as TransactionType)}
          />
        </div>
        <FormField
          label="Valor (R$)"
          type="number"
          inputMode="decimal"
          min="0.01"
          step="0.01"
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          error={errors.amount}
        />
        <FormField
          label="Categoria"
          maxLength={60}
          placeholder="Ex.: Projetos"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          error={errors.category}
        />
        <FormField
          label="Descrição"
          maxLength={255}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          error={errors.description}
        />
        <FormField
          label="Data"
          type="date"
          value={transactionDate}
          onChange={(event) => setTransactionDate(event.target.value)}
          error={errors.transactionDate}
        />
        {errorMessage && (
          <p role="alert" className="rounded-md bg-danger-100 p-3 text-sm font-medium text-danger">
            {errorMessage}
          </p>
        )}
      </form>
    </Modal>
  );
}
