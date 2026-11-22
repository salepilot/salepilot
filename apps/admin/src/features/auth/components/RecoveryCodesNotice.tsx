import { Link } from 'react-router-dom';
import { Icon } from '@salepilot/ui';
import { CP_PATHS } from '@/app/router/routes.constants';
import { formatNumber, t } from '@/shared/i18n';
import { useSession } from '../session/SessionContext';
import { RECOVERY_CODES_LOW_THRESHOLD } from '@/shared/api';

/**
 * Aviso del inicio cuando quedan pocos códigos de recuperación (≤ 3, el mismo umbral del servidor). Lee la cuenta de la
 * sesión, que trae el conteo del último acceso o de la renovación. Sin segundo factor activo o sin dato, no avisa.
 */
export const RecoveryCodesNotice = () => {
  const { account } = useSession();
  const remaining = account?.recoveryCodesRemaining;
  if (!account?.mfaEnabled || remaining === undefined || remaining > RECOVERY_CODES_LOW_THRESHOLD) return null;
  const none = remaining === 0;

  return (
    <section
      aria-labelledby="recovery-low-title"
      className="flex flex-col gap-3 rounded-2xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-4 text-[var(--color-warning-text)] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-2">
        <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
        <div className="min-w-0">
          <h2 id="recovery-low-title" className="text-sm font-semibold">
            {none ? t('home.recoveryNoneTitle') : t('home.recoveryLowTitle')}
          </h2>
          <p className="text-sm">{none ? t('home.recoveryNoneBody') : t('home.recoveryLowBody', { count: formatNumber(remaining) })}</p>
        </div>
      </div>
      <Link
        to={CP_PATHS.accountSecurity}
        className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--color-surface)] px-4 text-sm font-medium text-[var(--color-text)] ring-1 ring-[var(--color-border)] hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
      >
        <Icon name="KeyRound" size="sm" />
        {t('home.recoveryLowAction')}
      </Link>
    </section>
  );
};
