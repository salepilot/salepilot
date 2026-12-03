import { useState } from 'react';
import { Badge, Button, Card, Dialog, ErrorState, Icon, LinkButton, Skeleton, UnsavedChangesGuard, useToast } from '@/shared/ui';
import { ApiError } from '@/shared/api';
import { useOnlineStatus } from '@/shared/hooks';
import { formatDate, useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { useDisableTotpMutation, useMfaStatus, useRegenerateRecoveryCodesMutation } from '../api/useMfaApi';
import { describeMfaError, RECOVERY_CODES_LOW, type FactorProof } from '../model/mfa';
import { FactorForm } from './FactorForm';
import { MethodIcon } from './MethodIcon';
import { ReauthDialog } from './ReauthDialog';
import { RecoveryCodesPanel } from './RecoveryCodesPanel';

const ERROR_ID = 'two-factor-action-error';
const NOT_ENABLED = 'mfa_not_enabled';
const REAUTH_REQUIRED = 'reauth_required';
const CARD_SKELETON_HEIGHT = 112;

type Action = 'disable' | 'regenerate';
/** Primero se confirma la identidad y después se pide el segundo factor. El token vive solo en memoria. */
type Flow = { step: 'idle' } | { step: 'reauth'; action: Action } | { step: 'factor'; action: Action; reauthToken: string } | { step: 'codes'; codes: string[] };

/** Seguridad → Métodos de acceso: estado de la verificación en dos pasos, desactivación y códigos de recuperación. */
export const TwoFactorCard = ({ hasPassword, email }: { hasPassword: boolean; email: string }) => {
  const { t } = useTranslation();
  const { showSuccess, showError } = useToast();
  const isOnline = useOnlineStatus();
  const { data: status, isLoading, error, refetch } = useMfaStatus();
  const disable = useDisableTotpMutation();
  const regenerate = useRegenerateRecoveryCodesMutation();
  const [flow, setFlow] = useState<Flow>({ step: 'idle' });
  const [actionError, setActionError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const isBusy = disable.isPending || regenerate.isPending;

  const start = (action: Action) => {
    setActionError(null);
    setFailures(0);
    setFlow({ step: 'reauth', action });
  };

  const close = () => {
    if (isBusy) return;
    setActionError(null);
    setFlow({ step: 'idle' });
  };

  const submit = async (action: Action, reauthToken: string, proof: FactorProof) => {
    setActionError(null);
    try {
      if (action === 'disable') {
        await disable.mutateAsync({ reauthToken, proof });
        setFlow({ step: 'idle' });
        showSuccess(t('auth.twoFactor.disabledToast'));
        return;
      }
      setFlow({ step: 'codes', codes: await regenerate.mutateAsync({ reauthToken, proof }) });
    } catch (err: unknown) {
      // La confirmación de identidad venció (5 minutos): se pide de nuevo.
      if (err instanceof ApiError && err.code === REAUTH_REQUIRED) {
        showError(t('auth.reauth.expired'));
        setFlow({ step: 'reauth', action });
        return;
      }
      // Cambió en otra pestaña o dispositivo: se cierra y se muestra el estado real.
      if (err instanceof ApiError && err.code === NOT_ENABLED) {
        showError(t('auth.twoFactor.notEnabled'));
        setFlow({ step: 'idle' });
        void refetch();
        return;
      }
      setFailures((count) => count + 1);
      setActionError(describeMfaError(err, t, 'auth.twoFactor.codeInvalid', 'auth.methods.saveError'));
    }
  };

  if (isLoading) {
    return (
      <div role="status" aria-busy="true">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton height={CARD_SKELETON_HEIGHT} className="w-full rounded-2xl" />
      </div>
    );
  }
  // Una recarga fallida no tapa lo que ya se ve (podría esconder los códigos recién generados).
  if (!status) return <ErrorState error={error} onRetry={() => void refetch()} />;

  return (
    <Card className="p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <MethodIcon method="twoFactor" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-text-muted)]" />
          <div className="min-w-0">
            <h2 className="text-base font-bold text-[var(--color-text)]">{t('auth.twoFactor.title')}</h2>
            <p className="text-xs text-[var(--color-text-muted)]">
              {status.enabled && status.enabledAt ? t('auth.twoFactor.enabledSince', { date: formatDate(status.enabledAt) }) : t('auth.twoFactor.description')}
            </p>
          </div>
        </div>
        <Badge variant={status.enabled ? 'success' : 'neutral'} className="shrink-0">{status.enabled ? t('auth.twoFactor.on') : t('auth.twoFactor.off')}</Badge>
      </div>

      {status.enabled ? (
        <>
          <p className={`text-sm ${status.recoveryCodesRemaining <= RECOVERY_CODES_LOW ? 'font-semibold text-[var(--color-warning-text)]' : 'text-[var(--color-text-muted)]'}`}>
            {t(status.recoveryCodesRemaining <= RECOVERY_CODES_LOW ? 'auth.twoFactor.codesLow' : 'auth.twoFactor.codesRemaining', { count: status.recoveryCodesRemaining })}
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" disabled={!isOnline} onClick={() => start('regenerate')}>
              <Icon name="RefreshCw" size={16} />
              <span>{t('auth.twoFactor.regenerate')}</span>
            </Button>
            <Button type="button" variant="danger" disabled={!isOnline} onClick={() => start('disable')}>
              <Icon name="X" size={16} />
              <span>{t('auth.twoFactor.disable')}</span>
            </Button>
          </div>
        </>
      ) : status.available ? (
        <LinkButton to={panelPath.accessTwoFactor()} variant="primary">
          <Icon name="ShieldCheck" size={16} />
          <span>{t('auth.twoFactor.enable')}</span>
        </LinkButton>
      ) : (
        <p className="text-sm text-[var(--color-text-muted)]">{t('auth.twoFactor.unavailable')}</p>
      )}

      <ReauthDialog
        isOpen={flow.step === 'reauth'}
        hasPassword={hasPassword}
        email={email}
        onClose={close}
        onConfirmed={(reauthToken) => {
          setActionError(null);
          setFlow((current) => (current.step === 'reauth' ? { step: 'factor', action: current.action, reauthToken } : current));
        }}
      />

      {flow.step === 'factor' && (
        <Dialog
          isOpen
          onClose={close}
          maxWidth="sm"
          title={t(flow.action === 'disable' ? 'auth.twoFactor.disableTitle' : 'auth.twoFactor.regenerateTitle')}
          description={t(flow.action === 'disable' ? 'auth.twoFactor.disableBody' : 'auth.twoFactor.regenerateBody')}
          dismissible={false}
        >
          <div className="space-y-4">
            {actionError && (
              <div id={ERROR_ID} role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold">
                {actionError}
              </div>
            )}
            <FactorForm
              isSubmitting={isBusy}
              disabled={!isOnline}
              failures={failures}
              errorId={ERROR_ID}
              hasError={actionError !== null}
              submitLabel={t(flow.action === 'disable' ? 'auth.twoFactor.disableConfirm' : 'auth.twoFactor.regenerate')}
              submitVariant={flow.action === 'disable' ? 'danger' : 'primary'}
              onSubmit={(proof) => submit(flow.action, flow.reauthToken, proof)}
              onModeChange={() => setActionError(null)}
            >
              <Button type="button" variant="ghost" onClick={close} disabled={isBusy}>
                <Icon name="X" size={14} />
                <span>{t('common.cancel')}</span>
              </Button>
            </FactorForm>
          </div>
        </Dialog>
      )}

      {flow.step === 'codes' && (
        <Dialog isOpen onClose={close} maxWidth="md" title={t('auth.twoFactor.codesTitle')} dismissible={false} showCloseButton={false}>
          <RecoveryCodesPanel codes={flow.codes} onDone={() => setFlow({ step: 'idle' })} />
        </Dialog>
      )}

      <UnsavedChangesGuard isDirty={flow.step === 'codes'} onDiscard={() => setFlow({ step: 'idle' })} showBanner={false} />
    </Card>
  );
};
