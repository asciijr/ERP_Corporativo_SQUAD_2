/** Códigos de diretoria aceitos pela API (DriveCard.category no backend). */
export type DriveCardCategory =
  'PRESIDENCIA' | 'GESTAO_DE_GENTE' | 'FINANCEIRO' | 'PROJETOS' | 'COMERCIAL' | 'GERAL';

export const DRIVE_CARD_CATEGORIES: readonly DriveCardCategory[] = [
  'PRESIDENCIA',
  'GESTAO_DE_GENTE',
  'FINANCEIRO',
  'PROJETOS',
  'COMERCIAL',
  'GERAL',
];

/** Rótulo exibido na tela para cada código (o backend guarda só o código). */
export const DRIVE_CATEGORY_LABELS: Record<DriveCardCategory, string> = {
  PRESIDENCIA: 'Presidência',
  GESTAO_DE_GENTE: 'Gestão de Gente',
  FINANCEIRO: 'Financeiro',
  PROJETOS: 'Projetos',
  COMERCIAL: 'Comercial',
  GERAL: 'Geral',
};

export interface DriveCardAuthor {
  id: string;
  name: string;
}

export interface DriveCard {
  id: string;
  title: string;
  description: string;
  driveUrl: string;
  category: DriveCardCategory;
  createdAt?: string;
  updatedAt?: string;
  createdBy: DriveCardAuthor | null;
}

export interface CreateDriveCardPayload {
  title: string;
  description: string;
  driveUrl: string;
  category: DriveCardCategory;
}

/** O PATCH /drive-cards/:id aceita os mesmos campos do cadastro. */
export type UpdateDriveCardPayload = CreateDriveCardPayload;
