import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Badge } from '../components/atoms/Badge';
import { Button } from '../components/atoms/Button';
import { Select } from '../components/atoms/Select';
import { SearchBar } from '../components/molecules/SearchBar';
import { AuditLogDetailModal } from '../components/organisms/AuditLogDetailModal';
import { AuditLogsTable } from '../components/organisms/AuditLogsTable';
import { useAuth } from '../hooks/AuthContext';
import { AuditLogItem, auditService } from '../services/auditService';
import {
  BASE_AUDIT_MODULES,
  exportAuditLogsToCsv,
  formatAuditActionSummary,
  formatAuditModule,
  formatRelativeTime,
} from '../utils/auditFormatters';

type AuditPeriodFilter = 'all' | 'today' | '7d' | '30d';

const PAGE_SIZE = 15;
const SKELETON_ROWS = [0, 1, 2, 3, 4];

const PERIOD_OPTIONS: Array<{ value: AuditPeriodFilter; label: string }> = [
  { value: 'all', label: 'Todo o período' },
  { value: 'today', label: 'Hoje' },
  { value: '7d', label: 'Últimos 7 dias' },
  { value: '30d', label: 'Últimos 30 dias' },
];

const lastUpdatedFormatter = new Intl.DateTimeFormat('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function matchesPeriod(isoTimestamp: string, period: AuditPeriodFilter, now: Date): boolean {
  if (period === 'all') {
    return true;
  }

  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) {
    return false;
  }

  if (period === 'today') {
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return date.getTime() >= startOfToday.getTime();
  }

  const days = period === '7d' ? 7 : 30;
  const cutoff = now.getTime() - days * 24 * 60 * 60 * 1000;
  return date.getTime() >= cutoff;
}

function TableSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Carregando logs de auditoria"
      className="overflow-hidden rounded-lg border border-border bg-surface shadow-card"
    >
      <div className="border-b border-border bg-blue-50 px-4 py-3">
        <div className="h-4 w-48 animate-pulse rounded-md bg-blue-100" />
      </div>
      <div className="divide-y divide-border">
        {SKELETON_ROWS.map((row) => (
          <div key={row} className="grid grid-cols-2 gap-4 px-4 py-4 sm:grid-cols-5">
            <div className="space-y-2">
              <div className="h-4 w-28 animate-pulse rounded-md bg-canvas" />
              <div className="h-3 w-16 animate-pulse rounded-md bg-canvas" />
            </div>
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 shrink-0 animate-pulse rounded-full bg-blue-100" />
              <div className="space-y-1.5">
                <div className="h-4 w-24 animate-pulse rounded-md bg-canvas" />
                <div className="h-3 w-16 animate-pulse rounded-md bg-canvas" />
              </div>
            </div>
            <div className="hidden items-center sm:flex">
              <div className="h-6 w-20 animate-pulse rounded-full bg-blue-100" />
            </div>
            <div className="hidden items-center sm:flex">
              <div className="h-6 w-28 animate-pulse rounded-full bg-canvas" />
            </div>
            <div className="hidden items-center sm:flex">
              <div className="h-4 w-full animate-pulse rounded-md bg-canvas" />
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">Carregando logs de auditoria...</span>
    </div>
  );
}

export function AuditLogsPage() {
  const { token } = useAuth();

  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [extraModules, setExtraModules] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedModule, setSelectedModule] = useState<string>('');
  const [periodFilter, setPeriodFilter] = useState<AuditPeriodFilter>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const latestRequestRef = useRef<number>(0);

  const loadLogs = useCallback(async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }

    const requestId = ++latestRequestRef.current;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const result = await auditService.getAuditLogs({
        module: selectedModule || undefined,
        token,
      });
      if (requestId !== latestRequestRef.current) {
        return;
      }

      setLogs(result);
      setLastUpdatedAt(new Date());

      const discoveredExtras = result
        .map((item) => item.module.trim().toUpperCase())
        .filter((mod) => mod.length > 0 && !BASE_AUDIT_MODULES.includes(mod));

      if (discoveredExtras.length > 0) {
        setExtraModules((previous) => Array.from(new Set([...previous, ...discoveredExtras])));
      }
    } catch (error) {
      if (requestId !== latestRequestRef.current) {
        return;
      }
      setErrorMessage(
        error instanceof Error && error.message
          ? error.message
          : 'Não foi possível carregar os logs de auditoria.',
      );
    } finally {
      if (requestId === latestRequestRef.current) {
        setIsLoading(false);
      }
    }
  }, [token, selectedModule]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  // Sempre volta para a primeira página quando qualquer filtro ou busca muda
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, selectedModule, periodFilter]);

  const moduleOptions = useMemo(() => {
    const allModules = [...BASE_AUDIT_MODULES, ...extraModules];
    return [
      { value: '', label: 'Todos os módulos' },
      ...allModules.map((moduleCode) => ({
        value: moduleCode,
        label: formatAuditModule(moduleCode),
      })),
    ];
  }, [extraModules]);

  const filteredLogs = useMemo(() => {
    const normalizedQuery = normalizeText(searchQuery.trim());
    const now = new Date();

    return logs.filter((log) => {
      if (!matchesPeriod(log.timestamp, periodFilter, now)) {
        return false;
      }

      if (!normalizedQuery) {
        return true;
      }

      const searchableFields = [
        log.author?.name ?? 'Sistema',
        log.author?.email ?? '',
        log.author?.roleTitle ?? '',
        log.action,
        formatAuditActionSummary(log.action),
        log.module,
        formatAuditModule(log.module),
        log.details ?? '',
      ];

      return searchableFields.some((field) => normalizeText(field).includes(normalizedQuery));
    });
  }, [logs, searchQuery, periodFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * PAGE_SIZE;
  const paginatedLogs = filteredLogs.slice(startIndex, startIndex + PAGE_SIZE);
  const endIndex = Math.min(startIndex + PAGE_SIZE, filteredLogs.length);

  const monitoredModulesCount = useMemo(() => {
    const unique = new Set(
      filteredLogs.map((item) => item.module.trim().toUpperCase()).filter(Boolean),
    );
    return unique.size;
  }, [filteredLogs]);

  const latestActivity = filteredLogs[0] ?? logs[0] ?? null;

  const hasActiveFilters =
    searchQuery.trim().length > 0 || selectedModule.length > 0 || periodFilter !== 'all';

  const handleClearFilters = () => {
    setSearchQuery('');
    setSelectedModule('');
    setPeriodFilter('all');
    setCurrentPage(1);
  };

  const handleExportCsv = () => {
    if (filteredLogs.length === 0) {
      return;
    }
    exportAuditLogsToCsv(filteredLogs);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-3xl font-bold uppercase text-brand-blue">
              Logs de Auditoria
            </h1>
            <Badge variant="navy">Somente leitura • Trilha imutável</Badge>
          </div>
          <p className="text-sm font-medium text-muted">
            Rastreabilidade transversal de ações críticas e mutações registradas no sistema
          </p>
          {lastUpdatedAt && (
            <p className="text-xs text-muted">
              Última atualização às {lastUpdatedFormatter.format(lastUpdatedAt)}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="secondary" loading={isLoading} onClick={() => void loadLogs()}>
            Atualizar
          </Button>
          <Button
            variant="primary"
            disabled={isLoading || filteredLogs.length === 0}
            onClick={handleExportCsv}
          >
            Exportar CSV
          </Button>
        </div>
      </header>

      {/* Faixa de resumo leve (3 mini-cards) */}
      <section aria-label="Resumo dos logs de auditoria" className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-l-4 border-border border-l-brand-blue bg-surface p-4 shadow-card">
          <p className="text-xs font-semibold uppercase text-muted">Registros exibidos</p>
          <p className="mt-1 text-xl font-extrabold text-brand-navy">
            {filteredLogs.length} de {logs.length} registros
          </p>
        </div>

        <div className="rounded-lg border border-l-4 border-border border-l-brand-navy bg-surface p-4 shadow-card">
          <p className="text-xs font-semibold uppercase text-muted">Módulos monitorados</p>
          <p className="mt-1 text-xl font-extrabold text-brand-navy">
            {monitoredModulesCount}{' '}
            <span className="text-sm font-semibold text-muted">
              {monitoredModulesCount === 1 ? 'módulo' : 'módulos'}
            </span>
          </p>
        </div>

        <div className="rounded-lg border border-l-4 border-border border-l-brand-green bg-surface p-4 shadow-card">
          <p className="text-xs font-semibold uppercase text-muted">Última atividade</p>
          {latestActivity ? (
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <p className="text-lg font-extrabold text-brand-navy">
                {formatRelativeTime(latestActivity.timestamp)}
              </p>
              <Badge variant="blue">{formatAuditModule(latestActivity.module)}</Badge>
            </div>
          ) : (
            <p className="mt-1 text-lg font-extrabold text-muted">Sem registros</p>
          )}
        </div>
      </section>

      {/* Barra de filtros responsiva */}
      <section
        aria-label="Filtros de logs de auditoria"
        className="rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="flex-1">
            <SearchBar
              id="audit-logs-search"
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Buscar por autor, e-mail, ação ou detalhes..."
              ariaLabel="Buscar logs de auditoria"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:items-center">
            <Select
              aria-label="Filtrar por módulo"
              className="lg:w-48"
              value={selectedModule}
              options={moduleOptions}
              onChange={(event) => setSelectedModule(event.target.value)}
            />

            <Select
              aria-label="Filtrar por período"
              className="lg:w-44"
              value={periodFilter}
              options={PERIOD_OPTIONS}
              onChange={(event) => setPeriodFilter(event.target.value as AuditPeriodFilter)}
            />

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleClearFilters}>
                Limpar filtros
              </Button>
            )}
          </div>
        </div>
      </section>

      {/* Conteúdo principal: loading, erro, vazio ou tabela + paginação */}
      {isLoading && logs.length === 0 ? (
        <TableSkeleton />
      ) : errorMessage ? (
        <section
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-lg border border-danger bg-danger-100 p-6 text-sm text-danger sm:flex-row sm:items-center"
        >
          <span className="font-medium">{errorMessage}</span>
          <Button variant="secondary" size="sm" onClick={() => void loadLogs()}>
            Tentar novamente
          </Button>
        </section>
      ) : filteredLogs.length === 0 ? (
        <section className="rounded-lg border border-border bg-surface p-8 text-center shadow-card">
          <h2 className="text-base font-extrabold text-brand-blue">
            {hasActiveFilters
              ? 'Nenhum registro encontrado para os filtros aplicados'
              : 'Nenhum log de auditoria registrado ainda'}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {hasActiveFilters
              ? 'Ajuste a busca, o módulo ou o período selecionado para ampliar os resultados.'
              : 'As ações críticas realizadas no ERP aparecerão automaticamente aqui.'}
          </p>
          {hasActiveFilters && (
            <div className="mt-4">
              <Button variant="secondary" size="sm" onClick={handleClearFilters}>
                Limpar filtros
              </Button>
            </div>
          )}
        </section>
      ) : (
        <div aria-busy={isLoading} className="space-y-4">
          <AuditLogsTable logs={paginatedLogs} onSelectLog={setSelectedLog} />

          <nav
            aria-label="Paginação dos logs de auditoria"
            className="flex flex-col items-center justify-between gap-3 rounded-lg border border-border bg-surface px-4 py-3 text-xs font-medium text-muted shadow-card sm:flex-row"
          >
            <p>
              Mostrando {startIndex + 1}–{endIndex} de {filteredLogs.length}{' '}
              {filteredLogs.length === 1 ? 'registro' : 'registros'}
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
              >
                Anterior
              </Button>
              <span className="px-2 font-semibold text-brand-navy">
                Página {safePage} de {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
              >
                Próxima
              </Button>
            </div>
          </nav>
        </div>
      )}

      <AuditLogDetailModal
        log={selectedLog}
        isOpen={selectedLog !== null}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
}

export default AuditLogsPage;
