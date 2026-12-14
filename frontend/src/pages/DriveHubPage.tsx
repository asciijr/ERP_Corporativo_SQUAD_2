import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button } from '../components/atoms/Button';
import { SearchBar } from '../components/molecules/SearchBar';
import { DriveCardFormModal } from '../components/organisms/DriveCardFormModal';
import { DriveLinkCard } from '../components/organisms/DriveLinkCard';
import { useAuth } from '../hooks/AuthContext';
import { driveService } from '../services/driveService';
import {
  CreateDriveCardPayload,
  DRIVE_CARD_CATEGORIES,
  DRIVE_CATEGORY_LABELS,
  DriveCard,
  DriveCardCategory,
} from '../types/drive';

const ALL_PARTITIONS_FILTER = 'TODAS';

type PartitionFilter = DriveCardCategory | typeof ALL_PARTITIONS_FILTER;

const PARTITION_FILTERS: readonly PartitionFilter[] = [
  ALL_PARTITIONS_FILTER,
  ...DRIVE_CARD_CATEGORIES,
];

/** Minúsculas e sem acento, para "reunioes" encontrar "Reuniões". */
function normalizeForSearch(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function DriveHubPage() {
  const { token, isPresidencia, isDirector } = useAuth();
  const canManageCards = isPresidencia || isDirector;

  const [cards, setCards] = useState<DriveCard[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedPartition, setSelectedPartition] =
    useState<PartitionFilter>(ALL_PARTITIONS_FILTER);

  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);
  const [editingCard, setEditingCard] = useState<DriveCard | null>(null);

  const loadCards = useCallback(async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const result = await driveService.listCards(token);
      setCards(result);
    } catch (error) {
      if (error instanceof Error && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage('Não foi possível carregar os cards do Google Drive.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadCards();
  }, [loadCards]);

  const filteredCards = useMemo(() => {
    const normalizedQuery = normalizeForSearch(searchQuery.trim());

    return cards.filter((card) => {
      if (selectedPartition !== ALL_PARTITIONS_FILTER && card.category !== selectedPartition) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return (
        normalizeForSearch(card.title).includes(normalizedQuery) ||
        normalizeForSearch(card.description).includes(normalizedQuery)
      );
    });
  }, [cards, searchQuery, selectedPartition]);

  const hasActiveFilters = searchQuery.length > 0 || selectedPartition !== ALL_PARTITIONS_FILTER;

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedPartition(ALL_PARTITIONS_FILTER);
  };

  const openForm = () => {
    setSaveErrorMessage(null);
    setEditingCard(null);
    setIsFormOpen(true);
  };

  const openEditForm = (card: DriveCard) => {
    setSaveErrorMessage(null);
    setEditingCard(card);
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingCard(null);
  };

  const handleSaveCard = async (payload: CreateDriveCardPayload) => {
    if (!token) {
      return;
    }

    setIsSaving(true);
    setSaveErrorMessage(null);

    try {
      if (editingCard) {
        const updatedCard = await driveService.updateCard(token, editingCard.id, payload);
        setCards((previous) =>
          previous.map((card) => (card.id === updatedCard.id ? updatedCard : card)),
        );
      } else {
        const createdCard = await driveService.createCard(token, payload);
        // A API lista do mais novo para o mais antigo: o card novo entra no topo
        setCards((previous) => [
          createdCard,
          ...previous.filter((card) => card.id !== createdCard.id),
        ]);
      }
      closeForm();
    } catch (error) {
      if (error instanceof Error && error.message) {
        setSaveErrorMessage(error.message);
      } else {
        setSaveErrorMessage(
          editingCard
            ? 'Não foi possível salvar as alterações do card.'
            : 'Não foi possível adicionar o card.',
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteCard = async (card: DriveCard) => {
    if (!token) {
      return;
    }

    setIsDeleting(true);
    setSaveErrorMessage(null);

    try {
      await driveService.deleteCard(token, card.id);
      setCards((previous) => previous.filter((item) => item.id !== card.id));
      closeForm();
    } catch (error) {
      if (error instanceof Error && error.message) {
        setSaveErrorMessage(error.message);
      } else {
        setSaveErrorMessage('Não foi possível excluir o card.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase text-brand-blue">
            HUB DO GOOGLE DRIVE
          </h1>
          <p className="mt-1 text-sm font-medium text-muted">
            Acesso rápido às pastas e documentos oficiais de cada diretoria
          </p>
        </div>
        {canManageCards && (
          <Button variant="primary" onClick={openForm}>
            Novo card
          </Button>
        )}
      </header>

      <section className="rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="w-full lg:max-w-md">
            <SearchBar
              id="drive-hub-search"
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Buscar pasta ou documento..."
              ariaLabel="Buscar pasta ou documento do Drive"
            />
          </div>

          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filtrar por diretoria"
          >
            {PARTITION_FILTERS.map((partition) => {
              const isSelected = selectedPartition === partition;
              const label =
                partition === ALL_PARTITIONS_FILTER ? 'Todas' : DRIVE_CATEGORY_LABELS[partition];

              return (
                <button
                  key={partition}
                  type="button"
                  onClick={() => setSelectedPartition(partition)}
                  aria-pressed={isSelected}
                  className={`min-h-10 cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-all duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue ${
                    isSelected
                      ? 'bg-brand-blue text-surface'
                      : 'border border-border bg-canvas text-brand-navy hover:bg-blue-50'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-border bg-surface p-8 text-center text-sm font-medium text-brand-navy shadow-card"
        >
          Carregando cards do Google Drive...
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="flex flex-col items-center justify-between gap-4 rounded-lg border border-danger bg-danger-100 p-6 text-sm text-danger sm:flex-row"
        >
          <span className="font-medium">{errorMessage}</span>
          <Button variant="secondary" size="sm" onClick={() => void loadCards()}>
            Tentar novamente
          </Button>
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-8 text-center shadow-card">
          <h2 className="text-base font-extrabold text-brand-blue">Nenhum card encontrado</h2>
          <p className="mt-1 text-sm text-muted">
            {hasActiveFilters
              ? 'Ajuste a busca ou escolha outra diretoria.'
              : 'Ainda não há pastas cadastradas no hub.'}
          </p>
          {hasActiveFilters && (
            <div className="mt-4">
              <Button variant="secondary" size="sm" onClick={clearFilters}>
                Limpar filtros
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredCards.map((card) => (
            <DriveLinkCard
              key={card.id}
              card={card}
              onEdit={canManageCards ? openEditForm : undefined}
            />
          ))}
        </div>
      )}

      {canManageCards && (
        <DriveCardFormModal
          isOpen={isFormOpen}
          isSaving={isSaving}
          isDeleting={isDeleting}
          errorMessage={saveErrorMessage}
          card={editingCard}
          onClose={closeForm}
          onSave={handleSaveCard}
          onDelete={handleDeleteCard}
        />
      )}
    </div>
  );
}

export default DriveHubPage;
