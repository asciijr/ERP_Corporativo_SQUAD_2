/** Códigos de diretoria aceitos pela API (DriveCard.category no backend). */
export type DriveCardCategory =
  'PRESIDENCIA' | 'RH' | 'FINANCEIRO' | 'PROJETOS' | 'COMERCIAL' | 'GERAL';

export const DRIVE_CARD_CATEGORIES: readonly DriveCardCategory[] = [
  'PRESIDENCIA',
  'RH',
  'FINANCEIRO',
  'PROJETOS',
  'COMERCIAL',
  'GERAL',
];

/** Rótulo exibido na tela para cada código (o backend guarda só o código). */
export const DRIVE_CATEGORY_LABELS: Record<DriveCardCategory, string> = {
  PRESIDENCIA: 'Presidência',
  RH: 'RH',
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
