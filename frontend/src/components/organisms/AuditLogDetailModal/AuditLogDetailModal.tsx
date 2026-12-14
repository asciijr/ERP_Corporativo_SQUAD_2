import { useEffect, useState } from 'react';
import { AuditLogItem } from '../../../services/auditService';
import {
  formatAuditActionSummary,
  formatAuditDateTime,
  formatAuditModule,
  formatRelativeTime,
  getAuditActionBadgeVariant,
  getAuditModuleBadgeVariant,
  parseAuditDetails,
} from '../../../utils/auditFormatters';
import { Avatar } from '../../atoms/Avatar';
import { Badge } from '../../atoms/Badge';
import { Button } from '../../atoms/Button';
import { Modal } from '../Modal';

export interface AuditLogDetailModalProps {
  log: AuditLogItem | null;
  isOpen: boolean;
  onClose: () => void;
}

export function AuditLogDetailModal({ log, isOpen, onClose }: AuditLogDetailModalProps) {
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    setCopied(false);
  }, [log?.id, isOpen]);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => {
      setCopied(false);
    }, 2000);
    return () => {
      window.clearTimeout(timer);
    };
  }, [copied]);

  if (!log) {
    return null;
  }

  const parsedDetails = parseAuditDetails(log.details);
  const authorName = log.author?.name ?? 'Sistema';
  const authorRole = log.author?.roleTitle || (log.author ? '' : 'Evento automático do sistema');
  const authorEmail = log.author?.email ?? '';
  const formattedDate = formatAuditDateTime(log.timestamp);
  const relativeDate = formatRelativeTime(log.timestamp);

  const copyPayload =
    parsedDetails.kind === 'json'
      ? parsedDetails.formatted
      : parsedDetails.kind === 'text'
        ? parsedDetails.text
        : `${log.module} | ${log.action} | ${log.id}`;

  const handleCopyDetails = async () => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(copyPayload);
        setCopied(true);
      }
    } catch {
      setCopied(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Detalhes do log de auditoria"
      subtitle="Registro somente leitura da trilha imutável do sistema"
      maxWidthClass="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={() => void handleCopyDetails()}>
            {copied ? 'Copiado!' : 'Copiar detalhes'}
          </Button>
          <Button variant="primary" onClick={onClose}>
            Fechar
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-canvas p-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={getAuditModuleBadgeVariant(log.module)}>
                {formatAuditModule(log.module)}
              </Badge>
              <Badge variant={getAuditActionBadgeVariant(log.action)}>{log.action}</Badge>
            </div>
            <p className="text-sm font-semibold text-brand-navy">
              {formatAuditActionSummary(log.action)}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-sm font-semibold text-brand-navy">{formattedDate}</p>
            {relativeDate && <p className="text-xs text-muted">{relativeDate}</p>}
            <p className="mt-0.5 font-mono text-xs text-muted">{log.timestamp}</p>
          </div>
        </div>

        <section aria-label="Informações do autor" className="space-y-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-brand-blue">Autor</h3>
          <div className="flex items-center gap-3 rounded-lg border border-border bg-surface p-3">
            <Avatar name={authorName} avatarUrl={log.author?.avatarUrl} size="md" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-brand-navy">{authorName}</p>
              {authorRole && <p className="truncate text-xs text-muted">{authorRole}</p>}
              {authorEmail && <p className="truncate text-xs text-brand-blue">{authorEmail}</p>}
            </div>
          </div>
        </section>

        <section aria-label="Identificador do registro" className="space-y-1.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-brand-blue">
            ID do registro
          </h3>
          <p className="break-all rounded-md border border-border bg-canvas px-3 py-2 font-mono text-xs text-brand-navy">
            {log.id}
          </p>
        </section>

        <section aria-label="Detalhes da operação" className="space-y-1.5">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-brand-blue">
            Detalhes
          </h3>
          {parsedDetails.kind === 'json' ? (
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-canvas p-3 font-mono text-xs text-brand-navy">
              {parsedDetails.formatted}
            </pre>
          ) : parsedDetails.kind === 'text' ? (
            <p className="whitespace-pre-wrap break-words rounded-lg border border-border bg-canvas p-3 text-sm text-brand-navy">
              {parsedDetails.text}
            </p>
          ) : (
            <p className="rounded-lg border border-border bg-canvas p-3 text-sm italic text-muted">
              Sem detalhes adicionais registrados
            </p>
          )}
        </section>
      </div>
    </Modal>
  );
}
