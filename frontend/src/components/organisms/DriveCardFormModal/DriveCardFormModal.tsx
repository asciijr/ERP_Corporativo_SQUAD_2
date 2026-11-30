import { FormEvent, useEffect, useState } from 'react';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';
import { FormField } from '../../molecules/FormField';
import { Modal } from '../Modal';
import {
  CreateDriveCardPayload,
  DRIVE_CARD_CATEGORIES,
  DRIVE_CATEGORY_LABELS,
  DriveCardCategory,
} from '../../../types/drive';

export interface DriveCardFormModalProps {
  isOpen: boolean;
  isSaving?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSave: (payload: CreateDriveCardPayload) => Promise<void> | void;
}

const CATEGORY_OPTIONS = DRIVE_CARD_CATEGORIES.map((category) => ({
  value: category,
  label: DRIVE_CATEGORY_LABELS[category],
}));

export function DriveCardFormModal({
  isOpen,
  isSaving = false,
  errorMessage = null,
  onClose,
  onSave,
}: DriveCardFormModalProps) {
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [driveUrl, setDriveUrl] = useState<string>('');
  const [category, setCategory] = useState<DriveCardCategory | ''>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setTitle('');
      setDescription('');
      setDriveUrl('');
      setCategory('');
      setValidationError(null);
    }
  }, [isOpen]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError(null);

    const trimmedTitle = title.trim();
    const trimmedDescription = description.trim();
    const trimmedUrl = driveUrl.trim();

    if (!trimmedTitle || !trimmedDescription || !trimmedUrl || !category) {
      setValidationError('Preencha título, descrição, link e diretoria.');
      return;
    }

    // A API só aceita links https (mesma regra do CreateDriveCardDto)
    if (!/^https:\/\/\S+$/i.test(trimmedUrl)) {
      setValidationError('O link deve começar com https://');
      return;
    }

    await onSave({
      title: trimmedTitle,
      description: trimmedDescription,
      driveUrl: trimmedUrl,
      category,
    });
  };

  const displayedError = validationError ?? errorMessage;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Novo card do Google Drive"
      subtitle="O card aparece para todos os membros na partição escolhida"
      maxWidthClass="max-w-lg"
    >
      {displayedError && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-danger bg-danger-100 px-3 py-2.5 text-sm font-medium text-danger"
        >
          {displayedError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <FormField
          id="drive-card-title"
          label="Título"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Ex.: Atas das Reuniões Gerais"
          disabled={isSaving}
        />

        <FormField
          id="drive-card-description"
          label="Descrição"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="O que a pasta ou o documento guarda"
          disabled={isSaving}
        />

        <FormField
          id="drive-card-url"
          label="Link do Google Drive"
          type="url"
          inputMode="url"
          value={driveUrl}
          onChange={(event) => setDriveUrl(event.target.value)}
          placeholder="https://drive.google.com/..."
          hint="Cole o link da pasta ou do arquivo oficial (começa com https://)."
          disabled={isSaving}
        />

        <div className="flex flex-col gap-1.5">
          <label htmlFor="drive-card-category" className="text-sm font-medium text-brand-navy">
            Diretoria
          </label>
          <Select
            id="drive-card-category"
            value={category}
            onChange={(event) => setCategory(event.target.value as DriveCardCategory)}
            options={CATEGORY_OPTIONS}
            placeholder="Selecione a partição"
            disabled={isSaving}
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
          <Button type="button" variant="secondary" onClick={onClose} disabled={isSaving}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={isSaving}>
            Adicionar card
          </Button>
        </div>
      </form>
    </Modal>
  );
}
