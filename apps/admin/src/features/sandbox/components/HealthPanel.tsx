import { Button, Icon, Skeleton, type IconName } from '@salepilot/ui';
import { classifyError } from '@/shared/api';
import { useOnlineStatus, useResource } from '@/shared/hooks';
import { formatNumber, t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { ErrorState, LoadingRegion } from '@/shared/ui';
import { fetchHealth, type HealthStatus } from '../api/sandboxApi';

const STYLES: Record<HealthStatus, { icon: IconName; classes: string }> = {
  ok: { icon: 'CircleCheck', classes: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]' },
  degraded: { icon: 'TriangleAlert', classes: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]' },
  down: { icon: 'Ban', classes: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]' },
};

/** Estado de salud: icono + texto, nunca solo color. */
const HealthBadge = ({ status }: { status: HealthStatus }) => (
  <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${STYLES[status].classes}`}>
    <Icon name={STYLES[status].icon} size="xs" />
    {t(`sandbox.health.status.${status}`)}
  </span>
);

/**
 * Salud del sistema: estado general, entorno y cada componente con su latencia. Se consulta al entrar y con «Actualizar»;
 * no hay sondeo automático (cada consulta toca la base).
 */
export const HealthPanel = ({ enabled }: { enabled: boolean }) => {
  const online = useOnlineStatus();
  const { data, error, isLoading, isRefreshing, refresh } = useResource(RESOURCE.health, (signal) => fetchHealth(signal), enabled);
  const kind = error === null ? null : classifyError(error, online);

  return (
    <section aria-labelledby="sandbox-health-title" className="flex flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="sandbox-health-title" className="text-base font-semibold">
          {t('sandbox.health.title')}
        </h2>
        <Button type="button" variant="outline" size="sm" onClick={refresh} isLoading={isRefreshing} disabled={isLoading || isRefreshing}>
          <Icon name="RefreshCw" size="sm" />
          {t('sandbox.health.refresh')}
        </Button>
      </div>
      {isLoading ? (
        <LoadingRegion>
          <Skeleton className="h-[8rem] rounded-xl" />
        </LoadingRegion>
      ) : null}
      {error !== null && !isLoading ? <ErrorState error={error} title={kind === 'forbidden' ? t('sandbox.forbiddenTitle') : t('sandbox.health.loadErrorTitle')} onRetry={refresh} /> : null}
      {data ? (
        <div aria-busy={isRefreshing} className={isRefreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <HealthBadge status={data.status} />
            <span className="text-[var(--color-text-muted)]">{t('sandbox.health.environment', { environment: t(`environment.${data.environment}`) })}</span>
          </div>
          <ul className="flex flex-col divide-y divide-[var(--color-border)]">
            {data.checks.map((check) => (
              <li key={check.name} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <span className="min-w-0 break-words text-sm font-medium">{check.name}</span>
                <span className="flex items-center gap-3">
                  <span className="text-xs text-[var(--color-text-muted)]">{t('sandbox.health.latency', { ms: formatNumber(check.latencyMs) })}</span>
                  <HealthBadge status={check.status} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
};
