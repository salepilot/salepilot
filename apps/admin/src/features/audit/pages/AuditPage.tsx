import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, EmptyState, FormField, Icon, Input, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useMediaQuery, useOnlineStatus, usePageTitle } from '@/shared/hooks';
import { formatNumber, t } from '@/shared/i18n';
import { TABLE_MEDIA_QUERY } from '@/shared/lib';
import { ErrorState, ListToolbar, LoadingRegion, SELECT_CLASSES } from '@/shared/ui';
import { AuditCards, AuditTable, actionLabel } from '../components/AuditList';
import { useAuditFeed } from '../hooks/useAuditFeed';
import { AUDIT_ACTIONS, hasAuditParams, parseAuditParams, toAuditSearch, type AuditFilters } from '../lib/auditParams';


/**
 * Auditoría (patrón 1F «listado con filtros»): registros de solo lectura del Audit Log, de lo más reciente a lo más antiguo,
 * con filtros en la URL y «Cargar más» por cursor. Tabla desde `xl`, tarjetas por debajo. Sin datos personales ni secretos:
 * el servidor ya los deja fuera del resumen.
 */
const AuditPage = () => {
  usePageTitle('routeTitles.audit');
  const [search, setSearch] = useSearchParams();
  const { can } = useSession();
  const online = useOnlineStatus();
  const isTable = useMediaQuery(TABLE_MEDIA_QUERY);
  const filters = useMemo(() => parseAuditParams(search), [search]);
  const canRead = can('audit:read');
  const feed = useAuditFeed(filters, canRead);

  const update = useCallback(
    (next: Partial<AuditFilters>): void => setSearch((current) => toAuditSearch({ ...parseAuditParams(current), ...next }, current), { replace: true }),
    [setSearch],
  );
  const clear = useCallback((): void => setSearch((current) => toAuditSearch({ action: '', tenantId: '', from: '', to: '' }, current), { replace: true }), [setSearch]);
  const isDirty = hasAuditParams(search);
  const kind = feed.error === null ? null : classifyError(feed.error, online);
  const forbidden = !canRead || kind === 'forbidden';
  const dateError = filters.from !== '' && filters.to !== '' && filters.from > filters.to ? t('audit.filters.dateOrder') : undefined;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.audit')} description={t('audit.subtitle')} />
      {forbidden ? (
        <EmptyState title={t('audit.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          <form
            role="search"
            aria-label={t('audit.filters.label')}
            onSubmit={(event) => event.preventDefault()}
            className={`${RESPONSIVE_GRID.filters} rounded-2xl border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4`}
          >
            <FormField label={t('audit.filters.action')}>
              <select className={SELECT_CLASSES} value={filters.action} onChange={(event) => update({ action: AUDIT_ACTIONS.find((action) => action === event.target.value) ?? '' })}>
                <option value="">{t('audit.filters.allActions')}</option>
                {AUDIT_ACTIONS.map((action) => (
                  <option key={action} value={action}>
                    {actionLabel(action)}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label={t('audit.filters.tenant')} hint={t('audit.filters.tenantHint')}>
              <Input
                value={filters.tenantId}
                maxLength={64}
                autoComplete="off"
                onChange={(event) => update({ tenantId: event.target.value.replace(/[^A-Za-z0-9_-]/g, '') })}
              />
            </FormField>
            <FormField label={t('audit.filters.from')} error={dateError}>
              <Input type="date" value={filters.from} max={filters.to === '' ? undefined : filters.to} onChange={(event) => update({ from: event.target.value })} />
            </FormField>
            <FormField label={t('audit.filters.to')}>
              <Input type="date" value={filters.to} min={filters.from === '' ? undefined : filters.from} onChange={(event) => update({ to: event.target.value })} />
            </FormField>
            {isDirty ? (
              <div className="flex items-end">
                <Button type="button" variant="outline" onClick={clear}>
                  <Icon name="X" size="sm" />
                  {t('audit.filters.clear')}
                </Button>
              </div>
            ) : null}
          </form>

          <ListToolbar
            isLoading={feed.isLoading}
            summary={feed.items ? t('audit.summary', { shown: formatNumber(feed.items.length), more: feed.hasMore ? t('audit.summaryMore') : '' }) : null}
          />
          {feed.isLoading ? (
            <LoadingRegion>
              <Skeleton className="h-[22rem] rounded-2xl" />
            </LoadingRegion>
          ) : null}
          {feed.error !== null && !feed.isLoading ? <ErrorState error={feed.error} title={t('audit.loadErrorTitle')} onRetry={feed.refresh} /> : null}
          {feed.items && feed.items.length === 0 && feed.error === null ? (
            <EmptyState
              title={isDirty ? t('audit.empty.title') : t('audit.empty.noneTitle')}
              description={isDirty ? t('audit.empty.body') : t('audit.empty.noneBody')}
              icon={<Icon name="ScrollText" size="lg" />}
              {...(isDirty ? { actionLabel: t('audit.empty.action'), actionIcon: <Icon name="X" size="sm" />, onAction: clear } : {})}
            />
          ) : null}
          {feed.items && feed.items.length > 0 ? (
            <div className="flex flex-col gap-4">
              {isTable ? <AuditTable entries={feed.items} /> : <AuditCards entries={feed.items} />}
              {feed.moreError !== null ? <ErrorState error={feed.moreError} title={t('audit.loadErrorTitle')} onRetry={feed.loadMore} /> : null}
              {feed.hasMore ? (
                <div className="flex justify-center">
                  <Button type="button" variant="outline" onClick={feed.loadMore} isLoading={feed.isLoadingMore} disabled={feed.isLoadingMore}>
                    <Icon name="ChevronDown" size="sm" />
                    {t('audit.loadMore')}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};

export default AuditPage;
