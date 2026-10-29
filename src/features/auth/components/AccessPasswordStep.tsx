import { useMemo, useState } from 'react';
import { authPath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from 'lucide-react';
import { MethodIcon } from './MethodIcon';
import { Button, FormField, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { createAccessPasswordSchema, type AccessPasswordValues } from '../model/validation';

interface AccessPasswordStepProps {
  email: string;
  isSubmitting: boolean;
  /** Falso cuando el servidor agotó el presupuesto de correos (AUTH_CODE_UNAVAILABLE). */
  canRequestCode: boolean;
  isRequestingCode: boolean;
  onSubmit: (values: AccessPasswordValues) => void | Promise<void>;
  onRequestCode: () => void | Promise<void>;
  onChangeEmail: () => void;
}

/** Paso 2: idéntico para cualquier correo (contraseña, código o recuperación). */
export const AccessPasswordStep = ({ email, isSubmitting, canRequestCode, isRequestingCode, onSubmit, onRequestCode, onChangeEmail }: AccessPasswordStepProps) => {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const schema = useMemo(() => createAccessPasswordSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AccessPasswordValues>({ resolver: zodResolver(schema) });

  // Mientras una acción está en curso, la otra queda deshabilitada para evitar dobles envíos.
  const isBusy = isSubmitting || isRequestingCode;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2">
        <span className="text-sm font-medium text-[var(--color-text)] break-all">{email}</span>
        <Button type="button" variant="ghost" size="sm" onClick={onChangeEmail} disabled={isBusy}>
          {t('auth.access.change')}
        </Button>
      </div>

      <FormField label={t('auth.password')} error={errors.password?.message} required>
        <Input
          {...register('password')}
          type={showPassword ? 'text' : 'password'}
          placeholder={t('auth.passwordPlaceholder')}
          autoComplete="current-password"
          disabled={isRequestingCode}
          endIcon={
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="pointer-events-auto text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] rounded disabled:opacity-60"
              aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              aria-pressed={showPassword}
              disabled={isBusy}
            >
              {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
            </button>
          }
        />
      </FormField>

      <Button type="submit" variant="primary" fullWidth isLoading={isSubmitting} disabled={isRequestingCode}>
        {t('auth.access.submit')}
      </Button>

      <div className="flex flex-col items-center gap-1">
        {canRequestCode && (
          <Button type="button" variant="ghost" onClick={() => void onRequestCode()} isLoading={isRequestingCode} disabled={isSubmitting}>
            <span className="inline-flex items-center gap-2">
              <MethodIcon method="code" className="h-4 w-4 shrink-0" />
              {t('auth.access.sendCode')}
            </span>
          </Button>
        )}
        {isBusy ? (
          <span aria-disabled="true" className="text-xs text-[var(--color-primary)] font-medium opacity-60">
            {t('auth.forgotPassword')}
          </span>
        ) : (
          <Link to={authPath.forgotPassword()} className="text-xs text-[var(--color-primary)] hover:underline font-medium">
            {t('auth.forgotPassword')}
          </Link>
        )}
      </div>
    </form>
  );
};
