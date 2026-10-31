import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { createForgotPasswordSchema, type ForgotPasswordFormValues } from '../model/validation';
import { FormField, Input, Button, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useMemo } from 'react';

interface ForgotPasswordFormProps {
  onSubmit: (data: ForgotPasswordFormValues) => void;
  isLoading: boolean;
}

export const ForgotPasswordForm = ({ onSubmit, isLoading }: ForgotPasswordFormProps) => {
  const { t } = useTranslation();
  const schema = useMemo(() => createForgotPasswordSchema(t), [t]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(schema),
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormField 
        label={t('auth.email')} 
        error={errors.email?.message}
        required
      >
        <Input
          {...register('email')}
          type="email"
          placeholder={t('auth.emailPlaceholder')}
          autoComplete="email"
          aria-invalid={!!errors.email}
        />
      </FormField>

      <Button
        type="submit"
        variant="primary"
        fullWidth
        isLoading={isLoading}
      >
        <Icon name="Send" size={16} />
        <span>{t('auth.forgotPasswordSubmit')}</span>
      </Button>
    </form>
  );
};
