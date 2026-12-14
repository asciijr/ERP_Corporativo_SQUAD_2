import { KeyboardEvent } from 'react';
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

export interface AuditLogsTableProps {
  logs: AuditLogItem[];
  onSelectLog: (log: AuditLogItem) => void;
}

function EyeIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"
      />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function AuditLogsTable({ logs, onSelectLog }: AuditLogsTableProps) {
  const handleRowKeyDown = (event: KeyboardEvent<HTMLElement>, log: AuditLogItem) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectLog(log);
    }
  };

  return (
    <div className="rounded-lg border border-border bg-surface shadow-card">
      {/* Versão desktop em tabela com rolagem horizontal contida */}
      <div className="hidden overflow-x-auto md:block">
        <table
          aria-label="Logs de auditoria do sistema"
          className="w-full border-collapse text-left text-sm"
        >
          <thead className="border-b border-border bg-blue-50 text-xs font-semibold uppercase text-brand-navy">
            <tr>
              <th scope="col" className="px-4 py-3">
                Data / Hora
              </th>
              <th scope="col" className="px-4 py-3">
                Autor
              </th>
              <th scope="col" className="px-4 py-3">
                Módulo
              </th>
              <th scope="col" className="px-4 py-3">
                Ação
              </th>
              <th scope="col" className="px-4 py-3">
                Detalhes
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {logs.map((log) => {
              const authorName = log.author?.name ?? 'Sistema';
              const authorRole = log.author?.roleTitle ?? '';
              const parsedDetails = parseAuditDetails(log.details);
              const detailsPreview =
                parsedDetails.kind === 'empty' ? 'Sem detalhes adicionais' : parsedDetails.preview;

              return (
                <tr
                  key={log.id}
                  tabIndex={0}
                  onClick={() => onSelectLog(log)}
                  onKeyDown={(event) => handleRowKeyDown(event, log)}
                  className="cursor-pointer transition-colors duration-150 hover:bg-blue-50/50 focus-visible:bg-blue-50/70 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-blue"
                >
                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    <div className="font-medium text-brand-navy">
                      {formatAuditDateTime(log.timestamp)}
                    </div>
                    <div className="text-xs text-muted">{formatRelativeTime(log.timestamp)}</div>
                  </td>

                  <td className="px-4 py-3 align-middle">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={authorName} avatarUrl={log.author?.avatarUrl} size="sm" />
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-brand-navy">{authorName}</div>
                        {authorRole && (
                          <div className="truncate text-xs text-muted">{authorRole}</div>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3 align-middle">
                    <Badge variant={getAuditModuleBadgeVariant(log.module)}>
                      {formatAuditModule(log.module)}
                    </Badge>
                  </td>

                  <td className="px-4 py-3 align-middle">
                    <div className="flex flex-col items-start gap-1">
                      <Badge variant={getAuditActionBadgeVariant(log.action)}>{log.action}</Badge>
                      <span className="text-xs text-muted">
                        {formatAuditActionSummary(log.action)}
                      </span>
                    </div>
                  </td>

                  <td className="max-w-xs px-4 py-3 align-middle">
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`truncate text-sm ${
                          parsedDetails.kind === 'empty' ? 'italic text-muted' : 'text-brand-navy'
                        }`}
                      >
                        {detailsPreview}
                      </span>
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onSelectLog(log);
                        }}
                        aria-label={`Ver detalhes do log ${log.action}`}
                        className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 rounded-md px-2.5 text-xs font-semibold text-brand-blue transition-colors hover:bg-blue-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
                      >
                        <EyeIcon />
                        <span>Ver</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Versão mobile (< md) em cards empilhados sem scroll horizontal */}
      <ul aria-label="Lista de logs de auditoria" className="divide-y divide-border md:hidden">
        {logs.map((log) => {
          const authorName = log.author?.name ?? 'Sistema';
          const authorRole = log.author?.roleTitle ?? '';
          const parsedDetails = parseAuditDetails(log.details);
          const detailsPreview =
            parsedDetails.kind === 'empty' ? 'Sem detalhes adicionais' : parsedDetails.preview;

          return (
            <li key={log.id} className="p-4">
              <button
                type="button"
                onClick={() => onSelectLog(log)}
                className="flex w-full cursor-pointer flex-col gap-3 rounded-md text-left transition-colors duration-150 hover:bg-blue-50/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant={getAuditModuleBadgeVariant(log.module)}>
                      {formatAuditModule(log.module)}
                    </Badge>
                    <Badge variant={getAuditActionBadgeVariant(log.action)}>{log.action}</Badge>
                  </div>
                  <span className="text-xs text-muted">{formatRelativeTime(log.timestamp)}</span>
                </div>

                <div className="flex items-center gap-2.5">
                  <Avatar name={authorName} avatarUrl={log.author?.avatarUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-brand-navy">{authorName}</p>
                    {authorRole && <p className="truncate text-xs text-muted">{authorRole}</p>}
                  </div>
                  <span className="text-xs font-medium text-muted">
                    {formatAuditDateTime(log.timestamp)}
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-xs font-semibold text-muted">
                    {formatAuditActionSummary(log.action)}
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <p
                      className={`truncate text-sm ${
                        parsedDetails.kind === 'empty' ? 'italic text-muted' : 'text-brand-navy'
                      }`}
                    >
                      {detailsPreview}
                    </p>
                    <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-blue">
                      <EyeIcon />
                      Ver
                    </span>
                  </div>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
