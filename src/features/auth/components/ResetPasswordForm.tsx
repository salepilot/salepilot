import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createResetPasswordSchema, type ResetPasswordFormValues } from '../model/validation';
import { FormAlert, FormField, PasswordInput, Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useMemo } from 'react';

interface ResetPasswordFormProps {
  onSubmit: (data: ResetPasswordFormValues) => void;
  isLoading: boolean;
  /** Nota breve sobre el paso (por ejemplo, que el código se comprueba al guardar). */
  hint?: string;
}

export const ResetPasswordForm = ({ onSubmit, isLoading, hint }: ResetPasswordFormProps) => {
  const { t } = useTranslation();
  const schema = useMemo(() => createResetPasswordSchema(t), [t]);
  
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(schema),
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {hint && <FormAlert variant="info" message={hint} />}

      <FormField 
        label={t('auth.password')} 
        error={errors.password?.message}
        required
      >
        <PasswordInput
          {...register('password')}
          placeholder={t('auth.passwordPlaceholder')}
          autoComplete="new-password"
          aria-invalid={!!errors.password}
        />
      </FormField>

      <FormField 
        label={t('auth.confirmPassword')} 
        error={errors.confirmPassword?.message}
        required
      >
        <PasswordInput
          {...register('confirmPassword')}
          placeholder={t('auth.passwordPlaceholder')}
          autoComplete="new-password"
          aria-invalid={!!errors.confirmPassword}
        />
      </FormField>

      <Button
        type="submit"
        variant="primary"
        fullWidth
        isLoading={isLoading}
      >
        <Icon name="Save" size={16} />
        <span>{t('auth.updatePassword')}</span>
      </Button>
    </form>
  );
};
