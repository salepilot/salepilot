import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, FormField, Icon, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { AUTOCORRECT_OFF } from '../model/auth.constants';
import { createRecoveryCodeSchema, RECOVERY_CODE_MAX, type FactorProof, type RecoveryCodeValues } from '../model/mfa';
import { OtpInput, OTP_LENGTH } from './OtpInput';

const SUBMIT_ICON_SIZE = 16;

interface FactorFormProps {
  isSubmitting: boolean;
  disabled?: boolean;
  /** Cambia con cada código rechazado: se limpian las casillas y vuelve el foco para reintentar. */
  failures: number;
  errorId: string;
  /** Hay un mensaje de error visible con `errorId`. */
  hasError: boolean;
  submitLabel: string;
  submitVariant?: 'primary' | 'danger';
  /** Enviar al completar los 6 dígitos. Se deja apagado en acciones destructivas. */
  autoSubmit?: boolean;
  /** En el alta solo vale el código de la app. */
  allowRecovery?: boolean;
  onSubmit: (proof: FactorProof) => void | Promise<void>;
  /** Al cambiar entre app y código de recuperación (para limpiar el error). */
  onModeChange?: () => void;
  /** Acciones secundarias bajo el botón principal. */
  children?: ReactNode;
}

/** Código de la app autenticadora o código de recuperación. Se usa en el acceso y en las acciones sobre el segundo factor. */
export const FactorForm = ({ isSubmitting, disabled = false, failures, errorId, hasError, submitLabel, submitVariant = 'primary', autoSubmit = false, allowRecovery = true, onSubmit, onModeChange, children }: FactorFormProps) => {
  const { t } = useTranslation();
  const [mode, setMode] = useState<'totp' | 'recovery'>('totp');
  const [code, setCode] = useState('');
  const codeRef = useRef<HTMLDivElement>(null);
  const isBlocked = isSubmitting || disabled;
  const schema = useMemo(() => createRecoveryCodeSchema(t('auth.twoFactor.recoveryCodeInvalid')), [t]);
  const { register, handleSubmit, reset, setFocus, formState: { errors } } = useForm<RecoveryCodeValues>({ resolver: zodResolver(schema), defaultValues: { recoveryCode: '' } });

  const [seenFailures, setSeenFailures] = useState(failures);
  if (failures !== seenFailures) {
    setSeenFailures(failures);
    setCode('');
  }

  useEffect(() => {
    if (failures === 0 || isBlocked) return;
    if (mode === 'totp') codeRef.current?.querySelector('input')?.focus();
    else setFocus('recoveryCode');
    // Solo al fallar o al desbloquearse; cambiar de modo no mueve el foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [failures, isBlocked]);

  const switchMode = () => {
    setMode(mode === 'totp' ? 'recovery' : 'totp');
    setCode('');
    reset();
    onModeChange?.();
  };

  const submitButton = (isIncomplete: boolean) => (
    <Button type="submit" variant={submitVariant} fullWidth isLoading={isSubmitting} disabled={disabled || isIncomplete}>
      <Icon name="ShieldCheck" size={SUBMIT_ICON_SIZE} />
      <span>{submitLabel}</span>
    </Button>
  );

  return (
    <div className="space-y-4">
      {mode === 'totp' ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (code.length === OTP_LENGTH && !isBlocked) void onSubmit({ code });
          }}
          className="space-y-4"
          noValidate
        >
          <p className="text-sm text-center text-[var(--color-text-muted)]">{t('auth.twoFactor.codeHint')}</p>
          <div ref={codeRef}>
            <OtpInput
              value={code}
              onChange={setCode}
              onComplete={(complete) => {
                if (autoSubmit && !isBlocked) void onSubmit({ code: complete });
              }}
              groupLabel={t('auth.twoFactor.codeLabel')}
              digitLabel={(n) => t('auth.signup.digitLabel', { n, total: OTP_LENGTH })}
              disabled={isBlocked}
              invalid={hasError && code === ''}
              describedBy={hasError ? errorId : undefined}
            />
          </div>
          {submitButton(code.length !== OTP_LENGTH)}
        </form>
      ) : (
        <form onSubmit={handleSubmit(({ recoveryCode }) => onSubmit({ recoveryCode }))} className="space-y-4" noValidate>
          <FormField label={t('auth.twoFactor.recoveryCodeLabel')} error={errors.recoveryCode?.message} required>
            <Input {...register('recoveryCode')} {...(hasError ? { 'aria-describedby': errorId } : {})} autoComplete="off" autoCapitalize="characters" autoCorrect={AUTOCORRECT_OFF} spellCheck={false} maxLength={RECOVERY_CODE_MAX} disabled={isBlocked} className="font-mono uppercase" />
          </FormField>
          {submitButton(false)}
        </form>
      )}
      <div className="flex flex-col items-center gap-1">
        {allowRecovery && (
          <Button type="button" variant="ghost" onClick={switchMode} disabled={isSubmitting}>
            <Icon name="KeyRound" size={14} />
            <span>{mode === 'totp' ? t('auth.twoFactor.useRecovery') : t('auth.twoFactor.useApp')}</span>
          </Button>
        )}
        {children}
      </div>
    </div>
  );
};
