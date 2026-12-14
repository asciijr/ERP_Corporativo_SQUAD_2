import { describe, expect, it } from 'vitest';
import { AuditLogItem } from '../services/auditService';
import {
  buildAuditLogsCsv,
  formatAuditDateTime,
  formatAuditModule,
  formatRelativeTime,
  getAuditActionBadgeVariant,
  parseAuditDetails,
  sanitizeCsvCell,
} from './auditFormatters';

describe('auditFormatters', () => {
  describe('formatAuditDateTime e formatRelativeTime', () => {
    it('formata data/hora em pt-BR no padrão dd/MM/yyyy HH:mm:ss e trata data inválida', () => {
      const localDate = new Date(2026, 11, 14, 15, 30, 5);
      expect(formatAuditDateTime(localDate.toISOString())).toBe('14/12/2026 15:30:05');
      expect(formatAuditDateTime('data-invalida')).toBe('Data inválida');
    });

    it('calcula tempo relativo legível em pt-BR', () => {
      const ref = new Date('2026-12-14T18:00:00.000Z');
      expect(formatRelativeTime('2026-12-14T17:59:30.000Z', ref)).toBe('agora há pouco');
      expect(formatRelativeTime('2026-12-14T17:48:00.000Z', ref)).toBe('há 12 min');
      expect(formatRelativeTime('2026-12-14T15:00:00.000Z', ref)).toBe('há 3h');
      expect(formatRelativeTime('2026-12-13T16:00:00.000Z', ref)).toBe('ontem');
      expect(formatRelativeTime('2026-12-09T18:00:00.000Z', ref)).toBe('há 5 dias');
    });
  });

  describe('formatAuditModule e getAuditActionBadgeVariant', () => {
    it('mapeia módulos conhecidos e faz fallback gracioso para módulos extras', () => {
      expect(formatAuditModule('AUTH')).toBe('Autenticação');
      expect(formatAuditModule('MEMBERS')).toBe('Membros');
      expect(formatAuditModule('DRIVE')).toBe('Google Drive');
      expect(formatAuditModule('TRAINING')).toBe('Playbook');
      expect(formatAuditModule('OKRS')).toBe('OKRs');
      expect(formatAuditModule('FINANCE')).toBe('Financeiro');
      expect(formatAuditModule('CRM')).toBe('CRM');
      expect(formatAuditModule('CUSTOM_PROJECTS')).toBe('Custom Projects');
    });

    it('define variante semântica do Badge conforme a ação', () => {
      expect(getAuditActionBadgeVariant('CREATE_TRANSACTION')).toBe('green');
      expect(getAuditActionBadgeVariant('REGISTER_MEMBER')).toBe('green');
      expect(getAuditActionBadgeVariant('UPDATE_DRIVE_CARD')).toBe('navy');
      expect(getAuditActionBadgeVariant('TOGGLE_SQUAD_PLAYBOOK_ITEM')).toBe('navy');
      expect(getAuditActionBadgeVariant('DELETE_DRIVE_CARD')).toBe('danger');
      expect(getAuditActionBadgeVariant('DEACTIVATE_MEMBER')).toBe('danger');
    });
  });

  describe('parseAuditDetails', () => {
    it('formata JSON válido de forma indentada sem falhar', () => {
      const parsed = parseAuditDetails('{"card":"Planilha","category":"FINANCEIRO"}');
      expect(parsed.kind).toBe('json');
      if (parsed.kind === 'json') {
        expect(parsed.formatted).toContain('"card": "Planilha"');
        expect(parsed.preview).toContain('card: Planilha');
      }
    });

    it('trata JSON malformado como texto simples sem lançar exceção', () => {
      const parsed = parseAuditDetails('{json-quebrado');
      expect(parsed).toEqual({
        kind: 'text',
        text: '{json-quebrado',
        preview: '{json-quebrado',
      });
    });

    it('retorna empty para detalhes nulos ou em branco', () => {
      expect(parseAuditDetails(null)).toEqual({ kind: 'empty' });
      expect(parseAuditDetails('   ')).toEqual({ kind: 'empty' });
    });
  });

  describe('sanitizeCsvCell e buildAuditLogsCsv', () => {
    it('protege contra CSV Injection prefixando fórmulas com apóstrofo e escapa aspas', () => {
      expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
      expect(sanitizeCsvCell('+1+2')).toBe('"\'+1+2"');
      expect(sanitizeCsvCell('-10')).toBe('"\'-10"');
      expect(sanitizeCsvCell('@SUM(A1:A2)')).toBe('"\'@SUM(A1:A2)"');
      expect(sanitizeCsvCell('Texto com "aspas" e acentuação: çãé')).toBe(
        '"Texto com ""aspas"" e acentuação: çãé"',
      );
    });

    it('gera CSV com BOM UTF-8, acentuação, aspas e fallback para autor nulo', () => {
      const logs: AuditLogItem[] = [
        {
          id: 'log-1',
          timestamp: new Date(2026, 11, 14, 10, 0, 0).toISOString(),
          authorId: 'user-1',
          module: 'FINANCE',
          action: 'CREATE_TRANSACTION',
          details: '=SUM(A1) — "Receita" de consultoria',
          author: {
            id: 'user-1',
            name: 'João Álvaro',
            email: 'joao@asciiej.com.br',
            roleTitle: 'Diretor Financeiro',
          },
        },
        {
          id: 'log-2',
          timestamp: new Date(2026, 11, 14, 11, 0, 0).toISOString(),
          authorId: 'sys',
          module: 'AUTH',
          action: 'LOGIN',
          details: null,
          author: null,
        },
      ];

      const csv = buildAuditLogsCsv(logs);
      expect(csv.startsWith('\uFEFF')).toBe(true);
      expect(csv).toContain(
        '"ID","Data/Hora","Autor","E-mail do Autor","Cargo","Módulo","Ação","Detalhes"',
      );
      expect(csv).toContain('"João Álvaro"');
      expect(csv).toContain('"Financeiro"');
      expect(csv).toContain('"\'=SUM(A1) — ""Receita"" de consultoria"');
      expect(csv).toContain('"Sistema"');
    });
  });
});
