import { useState } from 'react';
import { Button, Icon } from '@/shared/ui';
import { ApiError, type components } from '@/shared/api';
import { useOnlineStatus } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { useVerifyMfaMutation } from '../api/useMfaApi';
import { describeMfaError, type FactorProof } from '../model/mfa';
import { FactorForm } from './FactorForm';

const ERROR_ID = 'mfa-step-error';
const CHALLENGE_EXPIRED = 'AUTH_MFA_CHALLENGE_EXPIRED';

interface MfaStepProps {
  onVerified: (session: components['schemas']['AuthSession']) => void;
  /** Vuelve al correo; `expired` cuando el servidor ya no acepta el reto. */
  onRestart: (expired: boolean) => void;
}

/** Segundo paso del acceso. El reto vive en una cookie HttpOnly: aquí no se guarda nada. */
export const MfaStep = ({ onVerified, onRestart }: MfaStepProps) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const verify = useVerifyMfaMutation();
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);

  const handleSubmit = async (proof: FactorProof) => {
    setError(null);
    try {
      onVerified(await verify.mutateAsync(proof));
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === CHALLENGE_EXPIRED) {
        onRestart(true);
        return;
      }
      setFailures((count) => count + 1);
      setError(describeMfaError(err, t, 'auth.twoFactor.codeInvalid', 'auth.twoFactor.verifyFailed'));
    }
  };

  return (
    <div className="space-y-4">
      {error && (
        <div id={ERROR_ID} role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] rounded-xl text-xs font-semibold text-center border border-[var(--color-danger)]/20">
          {error}
        </div>
      )}
      {!isOnline && <p role="status" className="text-xs text-center text-[var(--color-text-muted)]">{t('auth.twoFactor.offline')}</p>}
      <FactorForm isSubmitting={verify.isPending} disabled={!isOnline} failures={failures} errorId={ERROR_ID} hasError={error !== null} submitLabel={t('auth.twoFactor.verify')} autoSubmit onSubmit={handleSubmit} onModeChange={() => setError(null)}>
        <Button type="button" variant="ghost" onClick={() => onRestart(false)} disabled={verify.isPending}>
          <Icon name="ArrowLeft" size={14} />
          <span>{t('auth.twoFactor.backToStart')}</span>
        </Button>
      </FactorForm>
    </div>
  );
};
