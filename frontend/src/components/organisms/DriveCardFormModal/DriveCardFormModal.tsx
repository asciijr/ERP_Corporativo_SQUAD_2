import { FormEvent, useEffect, useState } from 'react';
import { Button } from '../../atoms/Button';
import { Select } from '../../atoms/Select';
import { FormField } from '../../molecules/FormField';
import { Modal } from '../Modal';
import {
  CreateDriveCardPayload,
  DRIVE_CARD_CATEGORIES,
  DRIVE_CATEGORY_LABELS,
  DriveCard,
  DriveCardCategory,
} from '../../../types/drive';

export interface DriveCardFormModalProps {
  isOpen: boolean;
  isSaving?: boolean;
  errorMessage?: string | null;
  onClose: () => void;
  onSave: (payload: CreateDriveCardPayload) => Promise<void> | void;
  /** Card em edição. Sem ele, o modal cadastra um card novo. */
  card?: DriveCard | null;
  isDeleting?: boolean;
  /** Quando informado em modo de edição, exibe a opção de excluir o card. */
  onDelete?: (card: DriveCard) => Promise<void> | void;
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
  card = null,
  isDeleting = false,
  onDelete,
}: DriveCardFormModalProps) {
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [driveUrl, setDriveUrl] = useState<string>('');
  const [category, setCategory] = useState<DriveCardCategory | ''>('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState<boolean>(false);

  const isEditing = card !== null;
  const isBusy = isSaving || isDeleting;

  useEffect(() => {
    if (isOpen) {
      setTitle(card?.title ?? '');
      setDescription(card?.description ?? '');
      setDriveUrl(card?.driveUrl ?? '');
      setCategory(card?.category ?? '');
      setValidationError(null);
      setIsConfirmingDelete(false);
    }
  }, [isOpen, card]);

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

  const handleConfirmDelete = async () => {
    if (card && onDelete) {
      await onDelete(card);
    }
  };

  const displayedError = validationError ?? errorMessage;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? 'Editar card do Google Drive' : 'Novo card do Google Drive'}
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
          disabled={isBusy}
        />

        <FormField
          id="drive-card-description"
          label="Descrição"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="O que a pasta ou o documento guarda"
          disabled={isBusy}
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
          disabled={isBusy}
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
            disabled={isBusy}
          />
        </div>

        {isEditing && onDelete && isConfirmingDelete && (
          <div className="space-y-3 rounded-md border border-danger bg-danger-100 px-3 py-3 text-sm text-danger">
            <p className="font-medium">
              Tem certeza que deseja excluir este card? Esta ação não pode ser desfeita.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsConfirmingDelete(false)}
                disabled={isDeleting}
              >
                Manter card
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => void handleConfirmDelete()}
                loading={isDeleting}
                disabled={isSaving}
              >
                Confirmar exclusão
              </Button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <div>
            {isEditing && onDelete && !isConfirmingDelete && (
              <Button
                variant="danger"
                onClick={() => setIsConfirmingDelete(true)}
                disabled={isBusy}
              >
                Excluir card
              </Button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <Button type="button" variant="secondary" onClick={onClose} disabled={isBusy}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" loading={isSaving} disabled={isDeleting}>
              {isEditing ? 'Salvar alterações' : 'Adicionar card'}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
