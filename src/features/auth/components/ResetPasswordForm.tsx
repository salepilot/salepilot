import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createResetPasswordSchema, type ResetPasswordFormValues } from '../model/validation';
import { FormField, Input, Button, Icon, IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useMemo, useState } from 'react';

interface ResetPasswordFormProps {
  onSubmit: (data: ResetPasswordFormValues) => void;
  isLoading: boolean;
}

export const ResetPasswordForm = ({ onSubmit, isLoading }: ResetPasswordFormProps) => {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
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
      <FormField 
        label={t('auth.password')} 
        error={errors.password?.message}
        required
      >
        <Input
          {...register('password')}
          type={showPassword ? 'text' : 'password'}
          placeholder={t('auth.passwordPlaceholder')}
          autoComplete="new-password"
          aria-invalid={!!errors.password}
          endIcon={
            <IconButton
              variant="ghost"
              onClick={() => setShowPassword(!showPassword)}
              className="pointer-events-auto"
              aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              title={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
              aria-pressed={showPassword}
            >
              {showPassword ? <Icon name="EyeOff" size={18} /> : <Icon name="Eye" size={18} />}
            </IconButton>
          }
        />
      </FormField>

      <FormField 
        label={t('auth.confirmPassword')} 
        error={errors.confirmPassword?.message}
        required
      >
        <Input
          {...register('confirmPassword')}
          type={showPassword ? 'text' : 'password'}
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
