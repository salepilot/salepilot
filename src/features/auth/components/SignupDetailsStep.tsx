import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, FileWarning } from 'lucide-react';
import { Button, Checkbox, FormField, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { AUTH_PATHS } from '@/app/router/paths';
import { createSignupDetailsSchema, type SignupDetailsValues } from '../model/signupValidation';
import { EXTERNAL_LINK_REL } from '../model/auth.constants';

interface SignupDetailsStepProps {
  isSubmitting: boolean;
  onSubmit: (values: SignupDetailsValues) => void | Promise<void>;
}

export const SignupDetailsStep = ({ isSubmitting, onSubmit }: SignupDetailsStepProps) => {
  const { t } = useTranslation();
  const schema = useMemo(() => createSignupDetailsSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupDetailsValues>({
    resolver: zodResolver(schema),
    // Los términos nunca vienen preseleccionados.
    defaultValues: { fullName: '', businessName: '', password: '', acceptTerms: false },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <FormField label={t('auth.name')} error={errors.fullName?.message} required>
        <Input {...register('fullName')} type="text" placeholder={t('auth.fullNamePlaceholder')} autoComplete="name" />
      </FormField>

      <FormField label={t('auth.companyName')} error={errors.businessName?.message} required>
        <Input {...register('businessName')} type="text" placeholder={t('auth.companyNamePlaceholder')} autoComplete="organization" />
      </FormField>

      <FormField
        label={t('auth.signup.passwordOptional')}
        error={errors.password?.message}
        hint={
          <span className="flex items-start gap-1 text-xs text-[var(--color-text-muted)]">
            <Check className="w-3 h-3 mt-0.5 shrink-0 text-[var(--color-success-text)]" aria-hidden="true" />
            <span>{t('auth.signup.passwordHint')}</span>
          </span>
        }
      >
        <Input {...register('password')} type="password" autoComplete="new-password" />
      </FormField>

      {/* Texto legal pendiente: lo aporta el equipo legal; la IA no lo inventa. */}
      <div role="note" className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 space-y-1">
        <p className="flex items-center gap-2 text-xs font-bold text-[var(--color-text)]">
          <FileWarning className="w-4 h-4 shrink-0" aria-hidden="true" />
          {t('auth.signup.termsPendingTitle')}
        </p>
        <p className="text-xs text-[var(--color-text-muted)]">{t('auth.signup.termsPendingBody')}</p>
        <p className="text-xs text-[var(--color-text-muted)]">{t('auth.signup.termsPendingInstruction')}</p>
      </div>

      <div>
        <Checkbox
          {...register('acceptTerms')}
          label={
            <span className="text-xs text-[var(--color-text-muted)] leading-tight">
              {t('auth.acceptTermsPrefix')}{' '}
              <Link to={AUTH_PATHS.terms} target="_blank" rel={EXTERNAL_LINK_REL} className="text-[var(--color-primary)] font-semibold underline">
                {t('legalDocs.terms.title')}
              </Link>{' '}
              {t('auth.acceptTermsConnector')}{' '}
              <Link to={AUTH_PATHS.privacy} target="_blank" rel={EXTERNAL_LINK_REL} className="text-[var(--color-primary)] font-semibold underline">
                {t('legalDocs.privacy.title')}
              </Link>
              .
            </span>
          }
          error={!!errors.acceptTerms}
        />
        {errors.acceptTerms && (
          <p role="alert" className="text-xs text-[var(--color-danger-text)] mt-1">
            {errors.acceptTerms.message}
          </p>
        )}
      </div>

      <Button variant="primary" fullWidth isLoading={isSubmitting} type="submit">
        {t('auth.signup.submit')}
      </Button>
    </form>
  );
};
