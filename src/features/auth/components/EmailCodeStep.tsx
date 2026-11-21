import { useEffect, useRef, useState } from 'react';
import { Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { isMockingEnabled } from '@/shared/config/env';
import { OtpInput, OTP_LENGTH } from './OtpInput';
import { ResendTimer } from './ResendTimer';

interface EmailCodeStepProps {
  email: string;
  isVerifying: boolean;
  /** Hay un reenvío en curso: se bloquean las demás acciones del paso. */
  isResending?: boolean;
  hasError: boolean;
  errorId: string;
  /** Segundos de espera para reenviar; si el servidor pidió más con Retry-After, llegan aquí. */
  resendCooldownSeconds?: number | undefined;
  /** Texto propio del paso; por defecto, el del registro y el acceso. */
  message?: string;
  /** Aviso corto bajo el código (por ejemplo, cuándo vence). */
  hint?: string;
  /** Etiqueta de la salida del paso; por defecto «Cambiar correo». Con una propia (p. ej. «Cancelar») el correo no se puede cambiar. */
  changeLabel?: string;
  onVerify: (code: string) => void | Promise<void>;
  onResend: () => void | Promise<void>;
  onChangeEmail: () => void;
}

export const EmailCodeStep = ({ email, message, hint, changeLabel, isVerifying, isResending = false, hasError, errorId, resendCooldownSeconds, onVerify, onResend, onChangeEmail }: EmailCodeStepProps) => {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const isBusy = isVerifying || isResending;
  const otpRef = useRef<HTMLDivElement>(null);
  const handledErrorRef = useRef(false);

  // Tras un código inválido se vacían las casillas y el foco vuelve a la primera, para escribir de nuevo sin borrar.
  useEffect(() => {
    if (!hasError) {
      handledErrorRef.current = false;
      return;
    }
    if (isBusy || handledErrorRef.current) return;
    handledErrorRef.current = true;
    setCode('');
    otpRef.current?.querySelector('input')?.focus();
  }, [hasError, isBusy]);

  const handleResend = async () => {
    setCode('');
    await onResend();
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--color-text-muted)] text-center break-words">{message ?? t('auth.signup.codeSent', { email })}</p>
      <OtpInput
        ref={otpRef}
        value={code}
        onChange={setCode}
        onComplete={(complete) => {
          if (!isBusy) void onVerify(complete);
        }}
        groupLabel={t('auth.signup.codeLabel')}
        digitLabel={(n) => t('auth.signup.digitLabel', { n, total: OTP_LENGTH })}
        disabled={isBusy}
        invalid={hasError}
        describedBy={hasError ? errorId : undefined}
      />
      {hint && <p className="text-xs text-center text-[var(--color-text-muted)]">{hint}</p>}
      {isMockingEnabled && (
        <p className="text-xs text-center text-[var(--color-text-muted)]">{t('auth.signup.mockCodeHint')}</p>
      )}
      {isVerifying && (
        <p role="status" className="text-xs text-center text-[var(--color-text-muted)]">
          {t('auth.signup.verifying')}
        </p>
      )}
      <div className="flex flex-col items-center gap-1">
        <ResendTimer onResend={handleResend} disabled={isBusy} {...(resendCooldownSeconds !== undefined ? { cooldownSeconds: resendCooldownSeconds } : {})} />
        <Button type="button" variant="ghost" onClick={onChangeEmail} disabled={isBusy}>
          <Icon name={changeLabel ? 'X' : 'Pencil'} size={14} />
          <span>{changeLabel ?? t('auth.signup.changeEmail')}</span>
        </Button>
      </div>
    </div>
  );
};
