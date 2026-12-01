import { Icon, type IconName } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import type { UserStatus } from '../api/userSchema';

const STATUS_STYLES: Record<UserStatus, { icon: IconName; classes: string }> = {
  active: { icon: 'CircleCheck', classes: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]' },
  invited: { icon: 'Clock', classes: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]' },
  suspended: { icon: 'Ban', classes: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]' },
};

/** Estado de la persona: icono + texto, nunca solo color. */
export const UserStatusBadge = ({ status }: { status: UserStatus }) => {
  const style = STATUS_STYLES[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${style.classes}`}>
      <Icon name={style.icon} size="xs" />
      <span className="sr-only">{t('users.status.label')}: </span>
      {t(`users.status.${status}`)}
    </span>
  );
};
