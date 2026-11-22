import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, EmptyState, Icon, PageHeader, PAGE_WIDTH_CLASSES } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useMediaQuery, useOnlineStatus, usePageTitle } from '@/shared/hooks';
import { formatNumber, t } from '@/shared/i18n';
import { ErrorState, ListToolbar } from '@/shared/ui';
import { AuditCards } from '../components/AuditCards';
import { AuditFilters } from '../components/AuditFilters';
import { AuditSkeleton } from '../components/AuditSkeleton';
import { AuditTable } from '../components/AuditTable';
import { useAuditLog } from '../hooks/useAuditLog';
import { TABLE_MEDIA_QUERY } from '../lib/audit.constants';
import { EMPTY_AUDIT_PARAMS, hasAuditParams, parseAuditParams, toAuditSearch, type AuditParams } from '../lib/auditParams';

/**
 * Auditoría (patrón 1F «listado con filtros», solo lectura): `PageHeader` + filtros en la URL (`replace`) +
 * `ListToolbar` con contador honesto + vista única (tarjetas hasta `lg`, tabla compacta desde `xl`) + «Cargar más»
 * por cursor. Primera carga = esqueleto; cambio de filtro con datos visibles = atenuado e indicador `aria-live`.
 */
const AuditPage = () => {
  usePageTitle('routeTitles.audit');
  const [search, setSearch] = useSearchParams();
  const { can } = useSession();
  const online = useOnlineStatus();
  const isTable = useMediaQuery(TABLE_MEDIA_QUERY);
  const params = useMemo(() => parseAuditParams(search), [search]);
  const canRead = can('audit:read');
  const log = useAuditLog(params, canRead);

  const update = useCallback(
    (next: Partial<AuditParams>): void => setSearch((current) => toAuditSearch({ ...parseAuditParams(current), ...next }, current), { replace: true }),
    [setSearch],
  );
  const clear = useCallback((): void => setSearch((current) => toAuditSearch(EMPTY_AUDIT_PARAMS, current), { replace: true }), [setSearch]);

  const isDirty = hasAuditParams(search);
  const kind = log.error === null ? null : classifyError(log.error, online);
  const forbidden = !canRead || kind === 'forbidden';
  const items = log.items;
  const noneAtAll = items !== null && items.length === 0 && !isDirty;

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} flex flex-col gap-6`}>
      <PageHeader title={t('routeTitles.audit')} description={t('audit.subtitle')} />

      {forbidden ? (
        <EmptyState title={t('audit.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <AuditFilters params={params} onChange={update} onClear={clear} isDirty={isDirty} />
          <ListToolbar
            isLoading={log.isLoading}
            summary={items ? t(log.hasMore ? 'audit.summaryMore' : 'audit.summary', { shown: formatNumber(items.length) }) : null}
          />
          <p role="status" aria-live="polite" className="sr-only">
            {log.isRefreshing ? t('audit.updating') : ''}
          </p>
          {log.isLoading ? <AuditSkeleton /> : null}
          {log.error !== null && !log.isLoading && !log.isRefreshing ? <ErrorState error={log.error} title={t('audit.loadErrorTitle')} onRetry={log.refresh} /> : null}
          {items && items.length === 0 ? (
            <EmptyState
              title={noneAtAll ? t('audit.empty.noneTitle') : t('audit.empty.title')}
              description={noneAtAll ? t('audit.empty.noneBody') : t('audit.empty.body')}
              icon={<Icon name="ScrollText" size="lg" />}
              {...(noneAtAll ? {} : { actionLabel: t('audit.empty.action'), actionIcon: <Icon name="X" size="sm" />, onAction: clear })}
            />
          ) : null}
          {items && items.length > 0 ? (
            <div aria-busy={log.isRefreshing} className={`flex flex-col gap-4 ${log.isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
              {isTable ? <AuditTable entries={items} /> : <AuditCards entries={items} />}
              {log.moreError !== null ? <ErrorState error={log.moreError} title={t('audit.loadMoreErrorTitle')} onRetry={log.loadMore} /> : null}
              {log.hasMore && log.moreError === null ? (
                <Button type="button" variant="outline" className="self-center" onClick={log.loadMore} isLoading={log.isLoadingMore} disabled={log.isLoadingMore}>
                  <Icon name="ChevronDown" size="sm" />
                  {log.isLoadingMore ? t('audit.loadingMore') : t('audit.loadMore')}
                </Button>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};

export default AuditPage;
