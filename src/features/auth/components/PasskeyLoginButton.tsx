import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/shared/ui';
import { useTranslation, type TranslationKey } from '@/shared/i18n';
import { usePasskeyLoginMutation } from '../api/useAuthApi';
import { useAuth } from '../model/AuthContext';
import { authenticateWithPasskey, isConditionalPasskeySupported, isPasskeyAuthEnabled, isPasskeySupported, PasskeyError } from '../model/passkey';
import { getInternalReturnPath } from '../model/returnPath';
import { toSessionUser } from '../model/sessionUser';
import { MethodIcon } from './MethodIcon';

interface PasskeyLoginButtonProps {
  disabled?: boolean | undefined;
  /** Avisa al formulario hermano para que deshabilite sus acciones mientras se completa la ceremonia. */
  onBusyChange?: ((isBusy: boolean) => void) | undefined;
}

/** Acceso sin correo ni contraseña con una passkey del dispositivo. */
export const PasskeyLoginButton = ({ disabled = false, onBusyChange }: PasskeyLoginButtonProps) => {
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

  const returnState = location.state;

  // Autocompletado condicional: el navegador ofrece la passkey en el campo de correo; este botón queda de respaldo.
  // La solicitud queda pendiente sin bloquear el formulario y se aborta al salir de la pantalla.
  useEffect(() => {
    if (!isEnabled) return undefined;
    const controller = new AbortController();
    void (async () => {
      if (!(await isConditionalPasskeySupported()) || controller.signal.aborted) return;
      try {
        const session = await authenticateWithPasskey({ mediation: 'conditional', signal: controller.signal });
        if (controller.signal.aborted) return;
        startSession(session.accessToken, toSessionUser(session.user));
        navigate(getInternalReturnPath(returnState, ''), { replace: true });
      } catch (error: unknown) {
        if (controller.signal.aborted || (error instanceof PasskeyError && error.reason === 'cancelled')) return;
        setErrorKey('auth.accessError.passkeyFailed');
      }
    })();
    return () => controller.abort();
  }, [isEnabled, navigate, returnState, startSession]);

  if (!isEnabled) return null;

  const handleClick = async () => {
    setErrorKey(null);
    try {
      const session = await passkeyLogin.mutateAsync(undefined);
      startSession(session.accessToken, toSessionUser(session.user));
      navigate(getInternalReturnPath(location.state, ''), { replace: true });
    } catch (error: unknown) {
      // Cancelar el diálogo es una decisión del usuario, no un error: no se muestra aviso.
      if (error instanceof PasskeyError && error.reason === 'cancelled') return;
      setErrorKey('auth.accessError.passkeyFailed');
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
