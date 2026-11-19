import { useMemo, useState } from 'react';
import { authPath, marketingOrigin } from '@/shared/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Checkbox, FormField, Input, Icon, IconButton, TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { createSignupDetailsSchema, type SignupDetailsValues, type SignupDraft } from '../model/signupValidation';
import { EmailChip } from './EmailChip';

interface SignupDetailsStepProps {
  /** Correo verificado; vacío cuando el servidor lo verificó con Google y aún no lo entrega al front. */
  email: string;
  isSubmitting: boolean;
  /** Lo que ya se había escrito, para no perderlo al volver a corregir el correo. */
  initialDraft?: SignupDraft;
  /** Se une a un negocio por invitación: no se pide el nombre del negocio (no se crea uno). */
  joiningTeam?: boolean;
  onSubmit: (values: SignupDetailsValues) => void | Promise<void>;
  /** Vuelve al paso 1 para corregir el correo (hay que verificarlo otra vez) y entrega lo escrito. */
  onChangeEmail: (draft: SignupDraft) => void;
}

export const SignupDetailsStep = ({ email, isSubmitting, initialDraft, joiningTeam = false, onSubmit, onChangeEmail }: SignupDetailsStepProps) => {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const schema = useMemo(() => createSignupDetailsSchema(t, { requireBusiness: !joiningTeam }), [t, joiningTeam]);
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<SignupDetailsValues>({
    resolver: zodResolver(schema),
    // Los términos nunca vienen preseleccionados y la contraseña nunca se conserva fuera del formulario.
    defaultValues: { fullName: initialDraft?.fullName ?? '', businessName: initialDraft?.businessName ?? '', password: '', acceptTerms: false },
  });
  const legalBase = marketingOrigin();
  const passwordLabel = showPassword ? t('auth.hidePassword') : t('auth.showPassword');

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {email !== '' && (
        <EmailChip
          email={email}
          status="verified"
          disabled={isSubmitting}
          onChange={() => onChangeEmail({ fullName: getValues('fullName'), businessName: getValues('businessName') })}
        />
      )}

      <FormField label={t('auth.name')} error={errors.fullName?.message} required>
        <Input {...register('fullName')} type="text" placeholder={t('auth.fullNamePlaceholder')} autoComplete="name" />
      </FormField>

      {!joiningTeam && (
        <FormField label={t('auth.companyName')} error={errors.businessName?.message} required>
          <Input {...register('businessName')} type="text" placeholder={t('auth.companyNamePlaceholder')} autoComplete="organization" />
        </FormField>
      )}

      <FormField
        label={t('auth.signup.passwordOptional')}
        error={errors.password?.message}
        hint={
          <span className="flex items-start gap-1 text-xs text-[var(--color-text-muted)]">
            <Icon size={12} name="Check" className="mt-0.5 shrink-0 text-[var(--color-success-text)]" />
            <span>{t('auth.signup.passwordHint')}</span>
          </span>
        }
      >
        <Input
          {...register('password')}
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          endIcon={
            <IconButton
              variant="ghost"
              onClick={() => setShowPassword(!showPassword)}
              className="pointer-events-auto"
              aria-label={passwordLabel}
              title={passwordLabel}
              aria-pressed={showPassword}
              disabled={isSubmitting}
            >
              {showPassword ? <Icon name="EyeOff" size={18} /> : <Icon name="Eye" size={18} />}
            </IconButton>
          }
        />
      </FormField>

      {/* Información legal de suscripción SaaS y Protección de Datos (Ley 1581 de 2012); el texto lo aporta el equipo legal. */}
      <div role="note" className="rounded-xl border border-[var(--color-primary)]/20 bg-[var(--color-primary)]/5 p-3 space-y-1">
        <p className="flex items-center gap-2 text-xs font-bold text-[var(--color-text)]">
          <Icon size="sm" name="ShieldCheck" className="shrink-0 text-[var(--color-primary)]" />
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

      <Button variant="primary" fullWidth isLoading={isSubmitting} type="submit"><Icon name="UserPlus" size="sm" />
        {t('auth.signup.submit')}
      </Button>
    </form>
  );
};
