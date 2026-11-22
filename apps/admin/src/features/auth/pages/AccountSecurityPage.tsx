import { useEffect, useRef } from 'react';
import { Button, Icon, PageHeader, PAGE_WIDTH_CLASSES } from '@salepilot/ui';
import { useOnlineStatus, usePageTitle } from '@/shared/hooks';
import { formatNumber, t } from '@/shared/i18n';
import { RecoveryCodesPanel } from '../components/RecoveryCodesPanel';
import { RegenerateCodesDialog } from '../components/RegenerateCodesDialog';
import { useRecoveryCodesRegenerate } from '../hooks/useRecoveryCodesRegenerate';
import { useSession } from '../session/SessionContext';
import { RECOVERY_CODES_LOW_THRESHOLD } from '@/shared/api';

/**
 * Seguridad de la cuenta (patrón 1F «ajustes»: `PageHeader` + secciones). Muestra el segundo factor y los códigos de
 * recuperación que quedan, y regenera los códigos con el TOTP vigente. Los códigos nuevos se muestran una vez con el
 * mismo componente del alta y se descartan al confirmar que se guardaron.
 */
const AccountSecurityPage = () => {
  usePageTitle('routeTitles.accountSecurity');
  const { account } = useSession();
  const online = useOnlineStatus();
  const regenerate = useRecoveryCodesRegenerate();
  const remaining = account?.recoveryCodesRemaining;
  const isLow = remaining !== undefined && remaining <= RECOVERY_CODES_LOW_THRESHOLD;
  const codesHeadingRef = useRef<HTMLHeadingElement>(null);
  const hasCodes = regenerate.codes !== null;

  const wasShowingCodes = useRef(false);

  // El botón que abre el diálogo desaparece al mostrar los códigos, y «Listo» al cerrarlos: en ambos cambios el foco va
  // al título de la sección (no se pierde en el documento).
  useEffect(() => {
    if (hasCodes !== wasShowingCodes.current) codesHeadingRef.current?.focus({ preventScroll: true });
    wasShowingCodes.current = hasCodes;
  }, [hasCodes]);

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} flex flex-col gap-6`}>
      <PageHeader title={t('routeTitles.accountSecurity')} description={t('security.subtitle')} />

      <section aria-labelledby="security-mfa-title" className="flex items-start gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
        <Icon name="ShieldCheck" variant="primary" className="mt-0.5 shrink-0" />
        <div className="min-w-0">
          <h2 id="security-mfa-title" className="text-base font-semibold">
            {t('security.mfaTitle')}
          </h2>
          <p className="text-sm text-[var(--color-text-muted)]">{t('security.mfaEnabled')}</p>
        </div>
      </section>

      <section aria-labelledby="security-codes-title" className="flex flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
        <div className="flex flex-col gap-1">
          <h2 id="security-codes-title" ref={codesHeadingRef} tabIndex={-1} className="text-base font-semibold outline-none">
            {regenerate.codes ? t('security.newCodesTitle') : t('security.codesTitle')}
          </h2>
          {regenerate.codes ? null : <p className="text-sm text-[var(--color-text-muted)]">{t('security.codesBody')}</p>}
        </div>

        <p role="status" aria-live="polite" className={regenerate.codes ? 'flex items-start gap-2 rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]' : 'sr-only'}>
          {regenerate.codes ? <Icon name="CircleCheck" size="sm" className="mt-0.5 shrink-0" /> : null}
          {regenerate.codes ? t('security.success') : ''}
        </p>

        {regenerate.codes && account ? (
          <RecoveryCodesPanel codes={regenerate.codes} email={account.email} doneLabel={t('security.done')} onDone={regenerate.dismissCodes} />
        ) : (
          <>
            <p className={`text-sm font-medium ${isLow ? 'text-[var(--color-warning-text)]' : 'text-[var(--color-text)]'}`}>
              {remaining === undefined ? t('security.remainingUnknown') : t('security.remaining', { count: formatNumber(remaining) })}
            </p>
            {isLow ? (
              <p className="flex items-start gap-2 text-sm text-[var(--color-warning-text)]">
                <Icon name="TriangleAlert" size="sm" className="mt-0.5 shrink-0" />
                {t('security.low')}
              </p>
            ) : null}
            {!online ? (
              <p role="status" className="flex items-start gap-2 text-sm text-[var(--color-text-muted)]">
                <Icon name="WifiOff" size="sm" className="mt-0.5 shrink-0" />
                {t('security.offline')}
              </p>
            ) : null}
            <Button variant="primary" className="self-start" disabled={!online} onClick={regenerate.open}>
              <Icon name="RefreshCw" size="sm" />
              {t('security.regenerate')}
            </Button>
          </>
        )}
      </section>

      <RegenerateCodesDialog state={regenerate} />
    </div>
  );
};

export default AccountSecurityPage;
