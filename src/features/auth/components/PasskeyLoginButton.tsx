import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui';
import { useTranslation, type TranslationKey } from '@/shared/i18n';
import { usePasskeyLoginMutation } from '../api/useAuthApi';
import { useAuth } from '../model/AuthContext';
import { isMfaChallenge } from '../model/mfa';
import { isPasskeyAuthEnabled, isPasskeySupported, PasskeyError } from '../model/passkey';
import { getInternalReturnPath } from '../model/returnPath';
import { toSessionUser } from '../model/sessionUser';
import { MethodIcon } from './MethodIcon';

interface PasskeyLoginButtonProps {
  disabled?: boolean;
  /** Avisa al formulario hermano para que deshabilite sus acciones mientras se completa la ceremonia. */
  onBusyChange?: (isBusy: boolean) => void;
  /** La passkey no verificó a la persona y la cuenta pide el segundo paso. */
  onMfaRequired: () => void;
}

/** Acceso sin correo ni contraseña con una passkey del dispositivo. */
export const PasskeyLoginButton = ({ disabled = false, onBusyChange, onMfaRequired }: PasskeyLoginButtonProps) => {
  const { t } = useTranslation();
  const { startSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const passkeyLogin = usePasskeyLoginMutation();
  const [errorKey, setErrorKey] = useState<TranslationKey | null>(null);

  const isEnabled = isPasskeyAuthEnabled() && isPasskeySupported();

  useEffect(() => {
    onBusyChange?.(passkeyLogin.isPending);
  }, [onBusyChange, passkeyLogin.isPending]);

  if (!isEnabled) return null;

  const handleClick = async () => {
    setErrorKey(null);
    try {
      const session = await passkeyLogin.mutateAsync();
      if (isMfaChallenge(session)) {
        onMfaRequired();
        return;
      }
      startSession(session.accessToken, toSessionUser(session.user));
      navigate(getInternalReturnPath(location.state, ''), { replace: true });
    } catch (error: unknown) {
      setErrorKey(
        error instanceof PasskeyError && error.reason === 'cancelled'
          ? 'auth.accessError.passkeyCancelled'
          : 'auth.accessError.passkeyFailed',
      );
    }
  };

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        fullWidth
        disabled={disabled}
        isLoading={passkeyLogin.isPending}
        onClick={() => void handleClick()}
      >
        <span className="inline-flex items-center gap-2">
          <MethodIcon method="passkey" />
          {t('auth.access.passkey')}
        </span>
      </Button>
      {errorKey && (
        <p role="alert" className="text-center text-xs font-semibold text-[var(--color-danger-text)]">
          {t(errorKey)}
        </p>
      )}
    </div>
  );
};
