import { useCallback, useState } from 'react';
import { EmptyState, Icon, PageHeader, RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { classifyError } from '@/shared/api';
import { useOnlineStatus, usePageTitle, useResource } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { ErrorState, LoadingRegion } from '@/shared/ui';
import { fetchFlags, type Flag } from '../api/flagsApi';
import { FlagCard } from '../components/FlagCard';

/**
 * Flags (patrón 1F «lista de tarjetas con edición»): cada bandera del catálogo cerrado con su valor global y sus
 * excepciones. Leer exige `flags:read`; editar, `flags:write` (solo SUPER_ADMIN). Sin `flags:write` la pantalla es de
 * solo lectura. El servidor decide siempre; la interfaz solo refleja.
 */
const FlagsPage = () => {
  usePageTitle('routeTitles.flags');
  const { can } = useSession();
  const online = useOnlineStatus();
  const canRead = can('flags:read');
  const canWrite = can('flags:write');
  const { data, error, isLoading, isRefreshing, refresh, apply } = useResource(RESOURCE.flags, (signal) => fetchFlags(signal), canRead);
  const [notice, setNotice] = useState<string | null>(null);

  const onSaved = useCallback(
    (saved: Flag): void => {
      if (data) apply(data.map((flag) => (flag.key === saved.key ? saved : flag)));
      setNotice(t('flags.saved', { key: saved.key }));
    },
    [data, apply],
  );
  const reload = useCallback((): void => {
    setNotice(null);
    refresh();
  }, [refresh]);

  const kind = error === null ? null : classifyError(error, online);
  const forbidden = !canRead || kind === 'forbidden';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t('routeTitles.flags')} description={canWrite ? t('flags.subtitle') : t('flags.subtitleReadOnly')} />
      <p role="status" aria-live="polite" className={notice ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
        {notice ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
        {notice}
      </p>
      {forbidden ? <EmptyState title={t('flags.forbiddenTitle')} description={t('forbidden.body')} icon={<Icon name="Lock" size="lg" />} /> : null}
      {!forbidden && isLoading ? (
        <LoadingRegion className={RESPONSIVE_GRID.entity}>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-[16rem] rounded-2xl" />
          ))}
        </LoadingRegion>
      ) : null}
      {!forbidden && error !== null && !isLoading && !isRefreshing ? <ErrorState error={error} title={t('flags.loadErrorTitle')} onRetry={refresh} /> : null}
      {!forbidden && data && data.length === 0 ? <EmptyState title={t('flags.emptyTitle')} description={t('flags.emptyBody')} icon={<Icon name="Flag" size="lg" />} /> : null}
      {!forbidden && data && data.length > 0 ? (
        <ul aria-busy={isRefreshing} className={`${RESPONSIVE_GRID.plans} ${isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}`}>
          {data.map((flag) => (
            <FlagCard key={`${flag.key}:${flag.version}`} flag={flag} canWrite={canWrite} onReload={reload} onSaved={onSaved} />
          ))}
        </ul>
      ) : null}
    </div>
  );
};

export default FlagsPage;
