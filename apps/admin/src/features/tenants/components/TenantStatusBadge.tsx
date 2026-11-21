import { Icon, type IconName } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { TenantStatus } from '../lib/tenants.constants';

const STATUS_STYLES: Record<TenantStatus, { icon: IconName; classes: string }> = {
  active: { icon: 'CircleCheck', classes: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]' },
  trial: { icon: 'Clock', classes: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]' },
  suspended: { icon: 'Ban', classes: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]' },
};

/** Estado del negocio: icono + texto, nunca solo color. Una señal, un significado. */
export const TenantStatusBadge = ({ status }: { status: TenantStatus }) => {
  const style = STATUS_STYLES[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${style.classes}`}>
      <Icon name={style.icon} size="xs" />
      <span className="sr-only">{t('tenants.status.label')}: </span>
      {t(`tenants.status.${status}`)}
    </span>
  );
};
