import { Badge, BadgeVariant } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { DRIVE_CATEGORY_LABELS, DriveCard, DriveCardCategory } from '../../../types/drive';

export interface DriveLinkCardProps {
  card: DriveCard;
  /** Quando informado, exibe o botão "Editar" (só para quem pode gerenciar cards). */
  onEdit?: (card: DriveCard) => void;
}

function getCategoryBadgeVariant(category: DriveCardCategory): BadgeVariant {
  if (category === 'PRESIDENCIA') {
    return 'navy';
  }
  if (category === 'FINANCEIRO') {
    return 'green';
  }
  return 'blue';
}

export function DriveLinkCard({ card, onEdit }: DriveLinkCardProps) {
  return (
    // O botão de editar fica fora do <a>: elemento interativo dentro de link é HTML inválido
    <article className="group flex h-full flex-col rounded-lg border border-border bg-surface shadow-card transition-all duration-150 ease-out hover:border-blue-200 hover:shadow-md">
      <a
        href={card.driveUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Abrir ${card.title} no Google Drive (abre em nova aba)`}
        className="flex flex-1 flex-col justify-between rounded-lg p-5 text-left transition-all duration-150 ease-out hover:bg-blue-50/40 active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <h3 className="text-base font-extrabold text-brand-blue group-hover:text-blue-700">
              {card.title}
            </h3>
            <svg
              className="mt-0.5 h-4 w-4 shrink-0 text-muted group-hover:text-brand-blue"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5"
              />
            </svg>
          </div>
          <p className="mt-1.5 text-sm text-brand-navy">{card.description}</p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <Badge variant={getCategoryBadgeVariant(card.category)}>
            {DRIVE_CATEGORY_LABELS[card.category]}
          </Badge>
          {card.createdBy && (
            <span className="text-xs text-muted">Adicionado por {card.createdBy.name}</span>
          )}
        </div>
      </a>

      {onEdit && (
        <div className="flex justify-end border-t border-border px-5 py-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(card)}
            aria-label={`Editar card ${card.title}`}
          >
            Editar
          </Button>
        </div>
      )}
    </article>
  );
}
