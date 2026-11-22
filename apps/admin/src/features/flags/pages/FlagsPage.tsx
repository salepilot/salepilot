import { useCallback, useState } from 'react';
import { EmptyState, Icon, PageHeader, PAGE_WIDTH_CLASSES, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useOnlineStatus, usePageTitle } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { ErrorState, ListToolbar, LoadingRegion } from '@/shared/ui';
import type { Flag } from '../api/flagSchema';
import { FlagCard } from '../components/FlagCard';
import { FlagEditDialog } from '../components/FlagEditDialog';
import { useFlags, useFlagSave } from '../hooks/useFlags';
import { SKELETON_CARDS } from '../lib/flags.constants';

/**
 * Flags (patrón 1F «listado de pocas tarjetas»): `PageHeader` + `ListToolbar` + tarjetas `entity` (1→2→3→4). Primera
 * carga = esqueleto con el alto final; recarga con datos visibles = atenuado e indicador `aria-live`. Cambiar una
 * bandera abre un diálogo con motivo obligatorio (If-Match: 409 ofrece cargar la versión más reciente).
 */
const FlagsPage = () => {
  usePageTitle('routeTitles.flags');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('flags:read');
  const canEdit = can('flags:write');
  const { data, error, isLoading, isRefreshing, refresh, setData } = useFlags(canRead);
  const [notice, setNotice] = useState<string | null>(null);

  const onSaved = useCallback(
    (flag: Flag): void => {
      setData((current) => (current ? { items: current.items.map((item) => (item.key === flag.key ? flag : item)) } : current));
      setNotice(t('flags.saved', { key: flag.key }));
    },
    [setData],
  );
  const save = useFlagSave(onSaved);
  const reload = useCallback((): void => {
    save.clearError();
    save.close();
    refresh();
  }, [save, refresh]);

  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  return (
    <div className={`${PAGE_WIDTH_CLASSES.wide} flex flex-col gap-6`}>
      <PageHeader title={t('routeTitles.flags')} description={t('flags.subtitle')} />

      {forbidden ? (
        <EmptyState title={t('flags.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} />
      ) : (
        <>
          {!canEdit ? <p className="text-sm text-[var(--color-text-muted)]">{t('flags.readOnly')}</p> : null}
          <ListToolbar isLoading={isLoading} summary={data ? t('flags.summary', { count: data.items.length }) : null} />
          <p role="status" aria-live="polite" className="sr-only">
            {isRefreshing ? t('flags.updating') : (notice ?? '')}
          </p>
          {notice !== null ? (
            <p className="flex items-center gap-2 rounded-xl bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]" aria-hidden="true">
              <Icon name="CircleCheck" size="sm" />
              {notice}
            </p>
          ) : null}
          {isLoading ? (
            <LoadingRegion>
              <div className={RESPONSIVE_GRID.entity}>
                {Array.from({ length: SKELETON_CARDS }, (_, index) => (
                  <Skeleton key={index} className="h-[10rem] rounded-2xl" />
                ))}
              </div>
            </LoadingRegion>
          ) : null}
          {error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('flags.loadErrorTitle')} onRetry={refresh} /> : null}
          {data && data.items.length === 0 ? (
            <EmptyState
              title={t('flags.empty.title')}
              description={t('flags.empty.body')}
              icon={<Icon name="Flag" size="lg" />}
              actionLabel={t('common.retry')}
              actionIcon={<Icon name="RefreshCw" size="sm" />}
              onAction={refresh}
            />
          ) : null}
          {data && data.items.length > 0 ? (
            <ul aria-busy={isRefreshing} className={`${RESPONSIVE_GRID.entity} ${isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
              {data.items.map((flag) => (
                <li key={flag.key} className="min-w-0">
                  <FlagCard flag={flag} canEdit={canEdit} onEdit={save.open} />
                </li>
              ))}
            </ul>
          ) : null}
          <FlagEditDialog state={save} onReload={reload} />
        </>
      )}
    </div>
  );
};

export default FlagsPage;
