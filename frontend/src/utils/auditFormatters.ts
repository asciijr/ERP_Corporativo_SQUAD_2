import { BadgeVariant } from '../components/atoms/Badge';
import { AuditLogItem } from '../services/auditService';

export const AUDIT_MODULE_LABELS: Record<string, string> = {
  AUTH: 'Autenticação',
  MEMBERS: 'Membros',
  DRIVE: 'Google Drive',
  TRAINING: 'Playbook',
  OKRS: 'OKRs',
  FINANCE: 'Financeiro',
};

export const BASE_AUDIT_MODULES: readonly string[] = [
  'AUTH',
  'MEMBERS',
  'DRIVE',
  'TRAINING',
  'OKRS',
  'FINANCE',
];

const AUDIT_ACTION_LABELS: Record<string, string> = {
  REGISTER_MEMBER: 'Autocadastro de membro',
  LOGIN: 'Login realizado',
  CREATE_MEMBER: 'Cadastro de membro',
  UPDATE_MEMBER: 'Atualização de membro',
  UPDATE_MEMBER_ROLE: 'Atualização de cargo/permissão',
  UPDATE_MY_PROFILE: 'Atualização do próprio perfil',
  DEACTIVATE_MEMBER: 'Desativação de membro',
  CREATE_DRIVE_CARD: 'Criação de card no Drive',
  UPDATE_DRIVE_CARD: 'Edição de card no Drive',
  DELETE_DRIVE_CARD: 'Exclusão de card no Drive',
  CREATE_PLAYBOOK_ITEM: 'Criação de item no Playbook',
  UPDATE_PLAYBOOK_ITEM: 'Edição de item no Playbook',
  DELETE_PLAYBOOK_ITEM: 'Exclusão de item no Playbook',
  TOGGLE_INDIVIDUAL_PLAYBOOK_ITEM: 'Marcação no Playbook individual',
  TOGGLE_SQUAD_PLAYBOOK_ITEM: 'Marcação no Playbook do Squad',
  CREATE_OKR: 'Criação de OKR',
  UPDATE_OKR: 'Atualização de OKR',
  DELETE_OKR: 'Exclusão de OKR',
  CREATE_TRANSACTION: 'Registro de lançamento financeiro',
};

export type ParsedAuditDetails =
  | { kind: 'empty' }
  | { kind: 'json'; formatted: string; preview: string }
  | { kind: 'text'; text: string; preview: string };

const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

const dateOnlyFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

export function formatAuditDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return 'Data inválida';
  }
  return dateTimeFormatter.format(date).replace(', ', ' ');
}

export function formatRelativeTime(isoDate: string, referenceDate: Date = new Date()): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  const diffMs = referenceDate.getTime() - date.getTime();
  if (diffMs < 60_000) {
    return 'agora há pouco';
  }

  const diffMinutes = Math.floor(diffMs / 60_000);
  if (diffMinutes < 60) {
    return `há ${diffMinutes} min`;
  }

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `há ${diffHours}h`;
  }

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return 'ontem';
  }

  if (diffDays < 30) {
    return `há ${diffDays} dias`;
  }

  return dateOnlyFormatter.format(date);
}

export function formatAuditModule(moduleCode: string): string {
  const normalized = moduleCode.trim().toUpperCase();
  if (!normalized) {
    return 'Sistema';
  }
  if (AUDIT_MODULE_LABELS[normalized]) {
    return AUDIT_MODULE_LABELS[normalized];
  }

  if (normalized.length <= 3 && !normalized.includes('_')) {
    return normalized;
  }

  return normalized
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

export function getAuditModuleBadgeVariant(moduleCode: string): BadgeVariant {
  const normalized = moduleCode.trim().toUpperCase();
  if (normalized === 'AUTH' || normalized === 'FINANCE') {
    return 'navy';
  }
  if (normalized === 'TRAINING' || normalized === 'OKRS') {
    return 'green';
  }
  return 'blue';
}

export function getAuditActionBadgeVariant(action: string): BadgeVariant {
  const normalized = action.trim().toUpperCase();
  if (
    normalized.includes('DELETE') ||
    normalized.includes('REMOVE') ||
    normalized.includes('DEACTIVATE') ||
    normalized.includes('REVOKE')
  ) {
    return 'danger';
  }
  if (
    normalized.includes('CREATE') ||
    normalized.includes('REGISTER') ||
    normalized.includes('LOGIN') ||
    normalized.includes('APPROVE')
  ) {
    return 'green';
  }
  if (
    normalized.includes('UPDATE') ||
    normalized.includes('EDIT') ||
    normalized.includes('TOGGLE') ||
    normalized.includes('ASSIGN')
  ) {
    return 'navy';
  }
  return 'blue';
}

export function formatAuditActionSummary(action: string): string {
  const normalized = action.trim().toUpperCase();
  if (!normalized) {
    return 'Evento registrado';
  }
  if (AUDIT_ACTION_LABELS[normalized]) {
    return AUDIT_ACTION_LABELS[normalized];
  }
  return normalized
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word, index) =>
      index === 0 ? word.charAt(0).toUpperCase() + word.slice(1).toLowerCase() : word.toLowerCase(),
    )
    .join(' ');
}

function buildJsonPreview(parsed: unknown): string {
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const entries = Object.entries(parsed as Record<string, unknown>);
    if (entries.length === 0) {
      return '{}';
    }
    return entries
      .slice(0, 3)
      .map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)
      .join(' • ');
  }
  return JSON.stringify(parsed);
}

export function parseAuditDetails(details: string | null | undefined): ParsedAuditDetails {
  if (!details || details.trim().length === 0) {
    return { kind: 'empty' };
  }

  const trimmed = details.trim();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed !== null && typeof parsed === 'object') {
        return {
          kind: 'json',
          formatted: JSON.stringify(parsed, null, 2),
          preview: buildJsonPreview(parsed),
        };
      }
    } catch {
      // Não é JSON válido: trata como texto simples sem lançar exceção
    }
  }

  const singleLinePreview = trimmed.replace(/\s+/g, ' ');
  return {
    kind: 'text',
    text: trimmed,
    preview: singleLinePreview,
  };
}

/**
 * Protege contra CSV Injection (CWE-1236) prefixando com apóstrofo valores que
 * iniciem com caracteres de fórmula (=, +, -, @, tab ou CR) e escapando aspas.
 */
export function sanitizeCsvCell(rawValue: string | null | undefined): string {
  const value = rawValue ?? '';
  const trimmedStart = value.trimStart();
  const startsWithFormulaChar = trimmedStart.length > 0 && /^[=+\-@\t\r]/.test(trimmedStart);
  const safeValue = startsWithFormulaChar ? `'${value}` : value;
  const escaped = safeValue.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function buildAuditLogsCsv(logs: AuditLogItem[]): string {
  const headers = [
    'ID',
    'Data/Hora',
    'Autor',
    'E-mail do Autor',
    'Cargo',
    'Módulo',
    'Ação',
    'Detalhes',
  ];

  const rows = logs.map((log) => [
    sanitizeCsvCell(log.id),
    sanitizeCsvCell(formatAuditDateTime(log.timestamp)),
    sanitizeCsvCell(log.author?.name ?? 'Sistema'),
    sanitizeCsvCell(log.author?.email ?? ''),
    sanitizeCsvCell(log.author?.roleTitle ?? ''),
    sanitizeCsvCell(formatAuditModule(log.module)),
    sanitizeCsvCell(log.action),
    sanitizeCsvCell(log.details ?? ''),
  ]);

  const csvContent = [
    headers.map((header) => sanitizeCsvCell(header)).join(','),
    ...rows.map((row) => row.join(',')),
  ].join('\r\n');

  return `\uFEFF${csvContent}`;
}

export function exportAuditLogsToCsv(logs: AuditLogItem[], filename?: string): void {
  const csv = buildAuditLogsCsv(logs);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const today = new Date().toISOString().slice(0, 10);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename ?? `logs-auditoria-${today}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
