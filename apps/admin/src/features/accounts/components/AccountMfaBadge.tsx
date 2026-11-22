import { Icon, type IconName } from '@salepilot/ui';
import { RECOVERY_CODES_LOW_THRESHOLD, type CpAccount } from '@/shared/api';
import { formatNumber, t } from '@/shared/i18n';

type MfaState = 'enabled' | 'enrollmentOpen' | 'disabled';

const MFA_STYLES: Record<MfaState, { icon: IconName; classes: string }> = {
  enabled: { icon: 'ShieldCheck', classes: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)]' },
  enrollmentOpen: { icon: 'Clock', classes: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]' },
  disabled: { icon: 'Ban', classes: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]' },
};

const mfaStateOf = (account: CpAccount): MfaState =>
  account.mfaEnabled ? 'enabled' : account.mfaEnrollmentOpen ? 'enrollmentOpen' : 'disabled';

/** Estado del segundo factor: icono + texto, nunca solo color. «Alta de MFA abierta» tras un reset. */
export const AccountMfaBadge = ({ account }: { account: CpAccount }) => {
  const state = mfaStateOf(account);
  const style = MFA_STYLES[state];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${style.classes}`}>
      <Icon name={style.icon} size="xs" />
      <span className="sr-only">{t('accounts.mfa.label')}: </span>
      {t(`accounts.mfa.${state}`)}
    </span>
  );
};

/** Códigos de recuperación sin usar; «Sin dato» sin segundo factor activo; con pocos, el aviso va en texto e icono. */
export const RecoveryCount = ({ account }: { account: CpAccount }) => {
  const remaining = account.recoveryCodesRemaining;
  if (!account.mfaEnabled || remaining === undefined) return <span className="text-[var(--color-text-muted)]">{t('accounts.codesNone')}</span>;
  const low = remaining <= RECOVERY_CODES_LOW_THRESHOLD;
  return (
    <span className={`inline-flex items-center gap-1.5 tabular-nums ${low ? 'font-medium text-[var(--color-warning-text)]' : ''}`}>
      {low ? <Icon name="TriangleAlert" size="xs" /> : null}
      {formatNumber(remaining)}
      {low ? <span className="text-xs">{t('accounts.codesLow')}</span> : null}
    </span>
  );
};
