import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type LoginFormValues } from '../model/validation';
import { FormField, Input, Button, Checkbox } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

interface LoginFormProps {
  onSubmit: (data: LoginFormValues) => void;
  isLoading: boolean;
}

export const LoginForm = ({ onSubmit, isLoading }: LoginFormProps) => {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: localStorage.getItem('salepilot_remembered_username') || '',
      remember: localStorage.getItem('salepilot_remember_user') === 'true',
    },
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
          autoComplete="username"
          aria-invalid={!!errors.email}
        />
      </FormField>

      <FormField 
        label={t('auth.password')} 
        error={errors.password?.message}
        required
      >
        <Input
          {...register('password')}
          type={showPassword ? 'text' : 'password'}
          placeholder={t('auth.passwordPlaceholder')}
          autoComplete="current-password"
          aria-invalid={!!errors.password}
          endIcon={
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="pointer-events-auto text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors focus:outline-none"
              aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          }
        />
      </FormField>

      <div className="flex items-center justify-between">
        <Checkbox
          {...register('remember')}
          label={t('auth.rememberUser')}
        />
      </div>

      <Button
        type="submit"
        variant="primary"
        fullWidth
        isLoading={isLoading}
        className="mt-2"
      >
        {t('auth.submitLogin')}
      </Button>
    </form>
  );
};
