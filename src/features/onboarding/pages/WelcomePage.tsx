import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Card, FormField, Input, Select, SectorPicker, Skeleton, Icon } from '@/shared/ui';
import { withRequestId } from '@/shared/api/errors';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useOnboardingStatus, useSaveOnboardingProfile } from '../api/useOnboarding';
import { ACTIVATION_GUIDE_PATH, ALREADY_SELLING, DASHBOARD_PATH, SELLS_MAX_LENGTH } from '../api/onboarding.constants';
import { createProfileSchema, toProfileBody, type ProfileFormValues } from '../model/profile';

/** Bienvenida: tres preguntas opcionales sobre el negocio y paso a la guía de activación. */
export const WelcomePage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const [error, setError] = useState<string | null>(null);
  const saveProfile = useSaveOnboardingProfile();
  const { data: status, isLoading: isLoadingStatus } = useOnboardingStatus();

  const schema = useMemo(() => createProfileSchema(t), [t]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { sells: '', alreadySelling: ALREADY_SELLING.unanswered, sector: '' },
  });

  // El <h1> existe cuando termina la consulta del estado (antes solo hay un esqueleto): ahí recibe el foco.
  useEffect(() => {
    if (!isLoadingStatus) h1Ref.current?.focus({ preventScroll: true });
  }, [isLoadingStatus]);

  const goToGuide = () => navigate(ACTIVATION_GUIDE_PATH, { replace: true });

  const onSubmit = async (values: ProfileFormValues) => {
    setError(null);
    const body = toProfileBody(values);
    // Sin respuestas no se llama al servidor: el contrato exige al menos un campo.
    if (!body) {
      goToGuide();
      return;
    }
    try {
      await saveProfile.mutateAsync(body);
      goToGuide();
    } catch (err: unknown) {
      setError(withRequestId(t('onboarding.welcome.saveError'), err, t('errors.requestId')));
    }
  };

  // Quien ya terminó el onboarding no vuelve a las preguntas de bienvenida.
  if (status === 'completed') return <Navigate to={DASHBOARD_PATH} replace />;

  // Sin esperar el estado el formulario aparecería y desaparecería de golpe; si la consulta falla, se muestra igual.
  if (isLoadingStatus) {
    return (
      <div role="status" aria-busy="true" className={`${PAGE_WIDTH_CLASSES.form} py-4`}>
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton height={420} className="w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} py-4`}>
      <Card className="p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <p className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[var(--color-primary-light)] text-[var(--color-primary)]">
            <Icon size="xs" name="Sparkles" />
            <span>{t('onboarding.welcome.badge')}</span>
          </p>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] tracking-tight outline-none">
            {t('onboarding.welcome.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('onboarding.welcome.subtitle')}</p>
        </div>

        {error && (
          <div role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] text-xs font-semibold rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label={t('onboarding.welcome.sellsLabel')} hint={t('onboarding.welcome.sellsHint')} error={errors.sells?.message}>
            <Input {...register('sells')} type="text" maxLength={SELLS_MAX_LENGTH} autoComplete="off" />
          </FormField>

          <FormField label={t('onboarding.welcome.alreadySellingLabel')}>
            <Select
              {...register('alreadySelling')}
              options={[
                { value: ALREADY_SELLING.unanswered, label: t('onboarding.welcome.alreadySellingUnanswered') },
                { value: ALREADY_SELLING.yes, label: t('onboarding.welcome.alreadySellingYes') },
                { value: ALREADY_SELLING.no, label: t('onboarding.welcome.alreadySellingNo') },
              ]}
            />
          </FormField>

          <SectorPicker register={register('sector')} error={errors.sector?.message} />

          <p className="text-xs text-[var(--color-text-muted)]">{t('onboarding.welcome.region')}</p>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={goToGuide} disabled={saveProfile.isPending}><Icon name="SkipForward" size="sm" />
              {t('onboarding.welcome.skip')}
            </Button>
            <Button type="submit" variant="primary" isLoading={saveProfile.isPending}><Icon name="ArrowRight" size="sm" />
              {t('onboarding.welcome.continue')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
