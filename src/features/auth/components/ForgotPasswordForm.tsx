import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '../model/validation';
import { FormField, Input, Button } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

interface ForgotPasswordFormProps {
  onSubmit: (data: ForgotPasswordFormValues) => void;
  isLoading: boolean;
}

export const ForgotPasswordForm = ({ onSubmit, isLoading }: ForgotPasswordFormProps) => {
  const { t } = useTranslation();
  
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
        {t('auth.forgotPasswordTitle')}
      </Button>
    </form>
  );
};
