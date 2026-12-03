import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertBanner, Button, Card, DetailHeader, ErrorState, Icon, IconButton, LinkButton, Skeleton, UnsavedChangesGuard, useToast } from '@/shared/ui';
import { ApiError, type components } from '@/shared/api';
import { useOnlineStatus } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useAccessMethods } from '../api/useAuthApi';
import { useMfaStatus, useTotpConfirmMutation, useTotpSetupMutation } from '../api/useMfaApi';
import { FactorForm } from '../components/FactorForm';
import { ReauthDialog } from '../components/ReauthDialog';
import { RecoveryCodesPanel } from '../components/RecoveryCodesPanel';
import { useAuth } from '../model/AuthContext';
import { describeMfaError, isTwoFactorAuthEnabled } from '../model/mfa';

const ERROR_ID = 'two-factor-setup-error';
const ALREADY_ENABLED = 'mfa_already_enabled';
const SETUP_EXPIRED = 'mfa_setup_expired';
const REAUTH_REQUIRED = 'reauth_required';
const QR_SIZE = 192;
const SKELETON_HEIGHT = 176;
/** Grupos de 4 caracteres: la clave se lee y se transcribe mejor. */
const SECRET_GROUP = /.{1,4}/g;

type Step = { name: 'intro' } | { name: 'scan'; setup: components['schemas']['MfaTotpSetup'] } | { name: 'codes'; codes: string[] } | { name: 'done' };

/** Seguridad → Métodos de acceso → Verificación en dos pasos: alta guiada (patrón A2). El secreto y los códigos viven solo en memoria. */
export const TwoFactorSetup = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showSuccess, showError } = useToast();
  const isOnline = useOnlineStatus();
  const methods = useAccessMethods();
  const status = useMfaStatus();
  const setup = useTotpSetupMutation();
  const confirm = useTotpConfirmMutation();
  const [step, setStep] = useState<Step>({ name: 'intro' });
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isLoading = methods.isLoading || status.isLoading;

  useEffect(() => {
    if (!isLoading) headingRef.current?.focus({ preventScroll: true });
  }, [isLoading, step.name]);

  // Se navega después de repintar: así la guarda de salida ya está apagada.
  useEffect(() => {
    if (step.name !== 'done') return;
    showSuccess(t('auth.twoFactor.enabledToast'));
    navigate(panelPath.accessMethods(), { replace: true });
  }, [step.name, navigate, showSuccess, t]);

  if (!isTwoFactorAuthEnabled()) return <Navigate to={panelPath.accessMethods()} replace />;

  const header = (loading: boolean) => <DetailHeader title={t('auth.twoFactor.title')} headingRef={headingRef} backFallback={panelPath.accessMethods()} isLoading={loading} />;

  if (isLoading) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-stack-lg`}>
        {header(true)}
        <div role="status" aria-busy="true">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton height={SKELETON_HEIGHT} className="w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (!status.data || !methods.data || !user) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-stack-lg`}>
        {header(false)}
        <ErrorState error={status.error ?? methods.error} onRetry={() => void Promise.all([status.refetch(), methods.refetch()])} />
      </div>
    );
  }

  const handleReauth = async (reauthToken: string) => {
    setError(null);
    setIsConfirming(false);
    try {
      const created = await setup.mutateAsync(reauthToken);
      setFailures(0);
      setStep({ name: 'scan', setup: created });
    } catch (err: unknown) {
      setError(err instanceof ApiError && err.code === REAUTH_REQUIRED ? t('auth.reauth.expired') : describeMfaError(err, t, 'auth.twoFactor.setupCodeInvalid', 'auth.twoFactor.setupFailed'));
    }
  };

  const handleCode = async (code: string) => {
    setError(null);
    try {
      setStep({ name: 'codes', codes: await confirm.mutateAsync(code) });
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === SETUP_EXPIRED) {
        setStep({ name: 'intro' });
        setError(t('auth.twoFactor.setupExpired'));
        return;
      }
      // Se activó pero la respuesta (con los códigos) no llegó: hay que generar otros.
      if (err instanceof ApiError && err.code === ALREADY_ENABLED) {
        await status.refetch();
        setStep({ name: 'intro' });
        setError(t('auth.twoFactor.activatedWithoutCodes'));
        return;
      }
      setFailures((count) => count + 1);
      setError(describeMfaError(err, t, 'auth.twoFactor.setupCodeInvalid', 'auth.twoFactor.setupFailed'));
    }
  };

  const copySecret = async (secret: string) => {
    try {
      await navigator.clipboard.writeText(secret);
      showSuccess(t('auth.twoFactor.copied'));
    } catch {
      showError(t('auth.twoFactor.copyFailed'));
    }
  };

  const errorBox = error ? (
    <div id={ERROR_ID} role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold">
      {error}
    </div>
  ) : null;

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-stack-lg`}>
      {header(false)}
      {!isOnline && <AlertBanner variant="warning" title={t('auth.methods.offlineTitle')} description={t('auth.methods.offlineDesc')} />}

      {step.name === 'intro' && (
        <Card className="p-5 space-y-4">
          {errorBox}
          {status.data.enabled || !status.data.available ? (
            <>
              <p className="text-sm text-[var(--color-text-muted)]">{status.data.enabled ? t('auth.twoFactor.alreadyOn') : t('auth.twoFactor.unavailable')}</p>
              <LinkButton to={panelPath.accessMethods()} variant="outline">
                <Icon name="ArrowLeft" size={16} />
                <span>{t('auth.twoFactor.backToMethods')}</span>
              </LinkButton>
            </>
          ) : (
            <>
              <p className="text-sm text-[var(--color-text-muted)]">{t('auth.twoFactor.intro')}</p>
              <Button type="button" variant="primary" isLoading={setup.isPending} disabled={!isOnline} onClick={() => setIsConfirming(true)}>
                <Icon name="ShieldCheck" size={16} />
                <span>{t('auth.twoFactor.start')}</span>
              </Button>
            </>
          )}
        </Card>
      )}

      {step.name === 'scan' && (
        <Card className="p-4 sm:p-5">
          <div className={RESPONSIVE_GRID.detail}>
            <section className="min-w-0 space-y-3">
              <h2 className="text-base font-bold text-[var(--color-text)]">{t('auth.twoFactor.scanTitle')}</h2>
              <p className="text-sm text-[var(--color-text-muted)]">{t('auth.twoFactor.scanHint')}</p>
              {/* Fondo claro fijo: los lectores de QR necesitan módulos oscuros sobre blanco, también en tema oscuro. */}
              <img src={step.setup.qrDataUri} alt={t('auth.twoFactor.qrAlt')} width={QR_SIZE} height={QR_SIZE} className="mx-auto rounded-xl bg-white" />
              <p className="text-xs text-[var(--color-text-muted)]">{t('auth.twoFactor.manualKey')}</p>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 break-words rounded-xl bg-[var(--color-surface-subtle)] px-3 py-2 font-mono text-sm text-[var(--color-text)]">{step.setup.secret.match(SECRET_GROUP)?.join(' ')}</code>
                <IconButton icon={<Icon name="Copy" size={18} />} aria-label={t('auth.twoFactor.copyKey')} onClick={() => void copySecret(step.setup.secret)} />
              </div>
            </section>
            <section className="min-w-0 space-y-3">
              <h2 className="text-base font-bold text-[var(--color-text)]">{t('auth.twoFactor.confirmTitle')}</h2>
              {errorBox}
              <FactorForm isSubmitting={confirm.isPending} disabled={!isOnline} failures={failures} errorId={ERROR_ID} hasError={error !== null} submitLabel={t('auth.twoFactor.activate')} allowRecovery={false} autoSubmit onSubmit={(proof) => ('code' in proof ? handleCode(proof.code) : undefined)} />
            </section>
          </div>
        </Card>
      )}

      {step.name === 'codes' && (
        <Card className="p-5 space-y-4">
          <h2 className="text-base font-bold text-[var(--color-text)]">{t('auth.twoFactor.codesTitle')}</h2>
          <RecoveryCodesPanel codes={step.codes} onDone={() => setStep({ name: 'done' })} />
        </Card>
      )}

      <UnsavedChangesGuard isDirty={step.name === 'codes' || confirm.isPending} onDiscard={() => setStep({ name: 'intro' })} showBanner={false} />
      <ReauthDialog isOpen={isConfirming} hasPassword={methods.data.password} email={user.email} onClose={() => setIsConfirming(false)} onConfirmed={handleReauth} />
    </div>
  );
};
