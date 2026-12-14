import { ApiErrorEnvelope } from '../types/auth';
import { notifySessionExpired } from './session';

const AUTH_TOKEN_KEY = 'ascii_erp_token';

export interface AuditLogAuthor {
  id: string;
  name: string;
  email: string;
  roleTitle: string;
  department?: string;
  avatarUrl?: string | null;
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  authorId: string;
  module: string;
  action: string;
  details: string | null;
  author: AuditLogAuthor | null;
}

export interface GetAuditLogsParams {
  module?: string;
  page?: number;
  pageSize?: number;
  token?: string;
}

export class AuditServiceError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'AuditServiceError';
    this.status = status;
  }
}

const getApiBaseUrl = (): string => {
  return import.meta.env.VITE_API_URL || 'http://localhost:3000';
};

async function extractErrorMessage(response: Response, fallbackMessage: string): Promise<string> {
  try {
    const body = (await response.json()) as ApiErrorEnvelope;
    if (Array.isArray(body.message) && body.message.length > 0) {
      return body.message.join(' ');
    }
    if (
      typeof body.message === 'string' &&
      body.message.trim().length > 0 &&
      response.status < 500
    ) {
      return body.message;
    }
  } catch {
    // Usa mensagem padrão conforme o status HTTP
  }

  if (response.status === 401) {
    return 'Sessão expirada. Faça login novamente.';
  }
  if (response.status === 403) {
    return 'Acesso negado: a visualização dos logs de auditoria é restrita à Presidência e Diretoria.';
  }

  return fallbackMessage;
}

function normalizeAuthor(raw: unknown): AuditLogAuthor | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }

  const author = raw as Record<string, unknown>;
  const id = typeof author.id === 'string' ? author.id : '';
  const name = typeof author.name === 'string' ? author.name : '';

  if (!id && !name) {
    return null;
  }

  return {
    id,
    name: name || 'Usuário desconhecido',
    email: typeof author.email === 'string' ? author.email : '',
    roleTitle: typeof author.roleTitle === 'string' ? author.roleTitle : '',
    department: typeof author.department === 'string' ? author.department : undefined,
    avatarUrl: typeof author.avatarUrl === 'string' ? author.avatarUrl : null,
  };
}

export function normalizeAuditLog(raw: Record<string, unknown>): AuditLogItem {
  const rawTimestamp =
    typeof raw.timestamp === 'string'
      ? raw.timestamp
      : typeof raw.createdAt === 'string'
        ? raw.createdAt
        : '';

  return {
    id: typeof raw.id === 'string' ? raw.id : '',
    timestamp: rawTimestamp,
    authorId: typeof raw.authorId === 'string' ? raw.authorId : '',
    module: typeof raw.module === 'string' ? raw.module : '',
    action: typeof raw.action === 'string' ? raw.action : '',
    details: typeof raw.details === 'string' ? raw.details : null,
    author: normalizeAuthor(raw.author),
  };
}

function extractItemsArray(body: unknown): unknown[] {
  if (Array.isArray(body)) {
    return body;
  }
  if (body && typeof body === 'object') {
    const envelope = body as Record<string, unknown>;
    if (Array.isArray(envelope.data)) {
      return envelope.data;
    }
    if (Array.isArray(envelope.items)) {
      return envelope.items;
    }
  }
  return [];
}

export async function getAuditLogs(params?: GetAuditLogsParams): Promise<AuditLogItem[]> {
  const token = params?.token ?? localStorage.getItem(AUTH_TOKEN_KEY) ?? '';
  const query = new URLSearchParams();

  if (params?.module && params.module.trim().length > 0) {
    query.set('module', params.module.trim());
  }
  if (params?.page !== undefined) {
    query.set('page', String(params.page));
  }
  if (params?.pageSize !== undefined) {
    query.set('pageSize', String(params.pageSize));
  }

  const queryString = query.toString();
  const url = `${getApiBaseUrl()}/audit-logs${queryString ? `?${queryString}` : ''}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new AuditServiceError(
      'Não foi possível conectar ao servidor para carregar os logs de auditoria.',
    );
  }

  if (response.status === 401) {
    notifySessionExpired();
    throw new AuditServiceError('Sessão expirada. Faça login novamente.', 401);
  }

  if (!response.ok) {
    const message = await extractErrorMessage(
      response,
      'Não foi possível carregar os logs de auditoria.',
    );
    throw new AuditServiceError(message, response.status);
  }

  const body = (await response.json()) as unknown;
  const items = extractItemsArray(body);

  return items
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map(normalizeAuditLog)
    .filter((item) => item.id.length > 0 && item.action.length > 0);
}

export const auditService = {
  getAuditLogs,
};
