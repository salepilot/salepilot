import { Button, Icon, type IconName } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { SandboxHealth } from '../api/sandboxSchema';
import { KNOWN_CHECKS, type HEALTH_STATUSES } from '../lib/sandbox.constants';

type HealthStatus = (typeof HEALTH_STATUSES)[number];

const STYLES: Record<HealthStatus, { icon: IconName; classes: string }> = {
  ok: { icon: 'CircleCheck', classes: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]' },
  degraded: { icon: 'TriangleAlert', classes: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]' },
  down: { icon: 'Ban', classes: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]' },
};

/** Estado de un componente: icono + texto, nunca solo color. */
const StatusBadge = ({ status }: { status: HealthStatus }) => {
  const style = STYLES[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${style.classes}`}>
      <Icon name={style.icon} size="xs" />
      {t(`sandbox.health.status.${status}`)}
    </span>
  );
};

const checkLabel = (name: string): string => {
  const known = KNOWN_CHECKS.find((candidate) => candidate === name);
  return known === 'api' ? t('sandbox.health.checkNames.api') : known === 'database' ? t('sandbox.health.checkNames.database') : name;
};

export interface HealthCardProps {
  health: SandboxHealth;
  isRefreshing: boolean;
  onRefresh: () => void;
}

/** Salud del sistema: estado global, entorno y la latencia de cada componente. «Revisar de nuevo» es una recarga con datos visibles. */
export const HealthCard = ({ health, isRefreshing, onRefresh }: HealthCardProps) => (
  <section aria-labelledby="sandbox-health-title" aria-busy={isRefreshing} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 id="sandbox-health-title" className="text-base font-semibold">
          {t('sandbox.health.title')}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)]">{t('sandbox.health.environment', { environment: t(`environment.${health.environment}`) })}</p>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={health.status} />
        <Button type="button" variant="outline" size="sm" onClick={onRefresh} disabled={isRefreshing} isLoading={isRefreshing}>
          <Icon name="RefreshCw" size="sm" />
          {t('sandbox.health.refresh')}
        </Button>
      </div>
    </div>
    {health.checks.length === 0 ? (
      <p className="text-sm text-[var(--color-text-muted)]">{t('sandbox.health.empty')}</p>
    ) : (
      <ul className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${isRefreshing ? 'opacity-60' : ''}`}>
        {health.checks.map((check) => (
          <li key={check.name} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] px-3 py-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{checkLabel(check.name)}</p>
              <p className="text-xs tabular-nums text-[var(--color-text-muted)]">{t('sandbox.health.latency', { ms: check.latencyMs })}</p>
            </div>
            <StatusBadge status={check.status} />
          </li>
        ))}
      </ul>
    )}
  </section>
);
