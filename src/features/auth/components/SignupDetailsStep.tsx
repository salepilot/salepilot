import { useMemo } from 'react';
import { authPath, marketingOrigin } from '@/shared/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Checkbox, FormField, Input, Icon, TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { createSignupDetailsSchema, type SignupDetailsValues } from '../model/signupValidation';

interface SignupDetailsStepProps {
  email: string;
  isSubmitting: boolean;
  onSubmit: (values: SignupDetailsValues) => void | Promise<void>;
  /** Vuelve al paso 1 para corregir el correo (hay que verificarlo otra vez). */
  onChangeEmail: () => void;
}

export const SignupDetailsStep = ({ email, isSubmitting, onSubmit, onChangeEmail }: SignupDetailsStepProps) => {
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
  const legalBase = marketingOrigin();

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2">
        <span className="text-sm font-medium text-[var(--color-text)] break-all">{email}</span>
        <Button type="button" variant="ghost" size="sm" onClick={onChangeEmail} disabled={isSubmitting}>
          {t('auth.signup.changeEmail')}
        </Button>
      </div>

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
            <Icon name="Check" className="w-3 h-3 mt-0.5 shrink-0 text-[var(--color-success-text)]" />
            <span>{t('auth.signup.passwordHint')}</span>
          </span>
        }
      >
        <Input {...register('password')} type="password" autoComplete="new-password" />
      </FormField>

      {/* Información legal de suscripción SaaS y Protección de Datos (Ley 1581 de 2012) */}
      <div role="note" className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-3 space-y-1">
        <p className="flex items-center gap-2 text-xs font-bold text-[var(--color-text)]">
          <Icon name="ShieldCheck" className="w-4 h-4 shrink-0 text-[var(--color-primary)]" />
          {t('auth.signup.termsNoticeTitle')}
        </p>
        <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
          {t('auth.signup.termsNoticeBody')}
        </p>
      </div>

      <div>
        <Checkbox
          {...register('acceptTerms')}
          label={
            <span className="text-xs text-[var(--color-text-muted)] leading-tight">
              {t('auth.acceptTermsPrefix')}{' '}
              <TextLink href={`${legalBase}${authPath.terms()}`} external underline="always">
                {t('legalDocs.terms.title')}
              </TextLink>{' '}
              {t('auth.acceptTermsConnector')}{' '}
              <TextLink href={`${legalBase}${authPath.privacy()}`} external underline="always">
                {t('legalDocs.privacy.title')}
              </TextLink>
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
