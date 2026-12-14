/**
 * Códigos de categoria gravados no banco (DriveCard.category).
 * O rótulo com acento ("Presidência", "Gestão de Gente"...) fica no frontend.
 */
export const DRIVE_CARD_CATEGORIES = [
  'PRESIDENCIA',
  'GESTAO_DE_GENTE',
  'FINANCEIRO',
  'PROJETOS',
  'COMERCIAL',
  'GERAL',
] as const;

export type DriveCardCategory = (typeof DRIVE_CARD_CATEGORIES)[number];

/** Valor do campo `module` nos logs de auditoria deste módulo. */
export const DRIVE_AUDIT_MODULE = 'DRIVE';
