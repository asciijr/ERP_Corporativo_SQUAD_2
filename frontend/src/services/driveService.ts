import { ApiErrorEnvelope } from '../types/auth';
import {
  CreateDriveCardPayload,
  DRIVE_CARD_CATEGORIES,
  DriveCard,
  DriveCardCategory,
  UpdateDriveCardPayload,
} from '../types/drive';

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
    // Usa a mensagem padrão pelo status HTTP
  }

  if (response.status === 401) {
    return 'Sessão expirada. Faça login novamente.';
  }
  if (response.status === 403) {
    return 'Você não possui permissão para realizar esta operação.';
  }
  if (response.status === 400) {
    return 'Dados inválidos. Verifique os campos informados.';
  }

  return fallbackMessage;
}

function isDriveCardCategory(value: unknown): value is DriveCardCategory {
  return typeof value === 'string' && (DRIVE_CARD_CATEGORIES as readonly string[]).includes(value);
}

export function normalizeDriveCard(raw: Record<string, unknown>): DriveCard {
  const rawAuthor =
    raw.createdBy && typeof raw.createdBy === 'object'
      ? (raw.createdBy as Record<string, unknown>)
      : null;

  return {
    id: typeof raw.id === 'string' ? raw.id : '',
    title: typeof raw.title === 'string' ? raw.title : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    driveUrl: typeof raw.driveUrl === 'string' ? raw.driveUrl : '',
    category: isDriveCardCategory(raw.category) ? raw.category : 'GERAL',
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : undefined,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : undefined,
    createdBy:
      rawAuthor && typeof rawAuthor.id === 'string' && typeof rawAuthor.name === 'string'
        ? { id: rawAuthor.id, name: rawAuthor.name }
        : null,
  };
}

export const driveService = {
  /** Lista todos os cards; a busca e o filtro por diretoria são feitos na tela. */
  async listCards(token: string): Promise<DriveCard[]> {
    let response: Response;
    try {
      response = await fetch(`${getApiBaseUrl()}/drive-cards`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      throw new Error('Não foi possível conectar ao servidor para carregar os cards do Drive.');
    }

    if (!response.ok) {
      const message = await extractErrorMessage(
        response,
        'Não foi possível carregar os cards do Google Drive.',
      );
      throw new Error(message);
    }

    const body = (await response.json()) as unknown;
    if (!Array.isArray(body)) {
      return [];
    }

    return body
      .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
      .map(normalizeDriveCard)
      .filter((card) => card.id.length > 0 && card.driveUrl.length > 0);
  },

  async createCard(token: string, payload: CreateDriveCardPayload): Promise<DriveCard> {
    let response: Response;
    try {
      response = await fetch(`${getApiBaseUrl()}/drive-cards`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new Error('Não foi possível conectar ao servidor para salvar o card.');
    }

    if (!response.ok) {
      const message = await extractErrorMessage(response, 'Não foi possível adicionar o card.');
      throw new Error(message);
    }

    const body = (await response.json()) as Record<string, unknown>;
    return normalizeDriveCard(body);
  },

  async updateCard(
    token: string,
    cardId: string,
    payload: UpdateDriveCardPayload,
  ): Promise<DriveCard> {
    let response: Response;
    try {
      response = await fetch(`${getApiBaseUrl()}/drive-cards/${encodeURIComponent(cardId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
    } catch {
      throw new Error('Não foi possível conectar ao servidor para salvar o card.');
    }

    if (!response.ok) {
      const message = await extractErrorMessage(
        response,
        'Não foi possível salvar as alterações do card.',
      );
      throw new Error(message);
    }

    const body = (await response.json()) as Record<string, unknown>;
    return normalizeDriveCard(body);
  },

  async deleteCard(token: string, cardId: string): Promise<void> {
    let response: Response;
    try {
      response = await fetch(`${getApiBaseUrl()}/drive-cards/${encodeURIComponent(cardId)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    } catch {
      throw new Error('Não foi possível conectar ao servidor para excluir o card.');
    }

    if (!response.ok) {
      const message = await extractErrorMessage(response, 'Não foi possível excluir o card.');
      throw new Error(message);
    }
  },
};
