import { Icon, type IconName } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { Overview } from '../api/overviewSchema';

const HEALTH_STYLES: Record<Overview['health'], { icon: IconName; classes: string }> = {
  ok: { icon: 'CircleCheck', classes: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]' },
  degraded: { icon: 'TriangleAlert', classes: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]' },
  down: { icon: 'CircleAlert', classes: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]' },
};

/** Estado del servicio del contrato (`health`): icono + texto, nunca solo color. */
export const HealthBadge = ({ health }: { health: Overview['health'] }) => {
  const style = HEALTH_STYLES[health];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${style.classes}`}>
      <Icon name={style.icon} size="sm" />
      <span className="sr-only">{t('dashboard.health.label')}: </span>
      {t(`dashboard.health.${health}`)}
    </span>
  );
};
