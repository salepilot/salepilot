import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { ApiError, withRequestId } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useRBAC } from '@/shared/entitlements';
import { can } from '@/shared/permissions';
import { panelPath } from '@/shared/navigation';
import { BackButton, Button, Card, FormField, Icon, Input, Select, useToast } from '@/shared/ui';
import { useCreateLead } from '../api/useCreateLead';
import { CHANNEL_LABEL, CONVERSATIONS_PATH, LEAD_CHANNELS, type LeadChannel } from '../api/conversations.constants';

const PHONE_PATTERN = /^\+?\d{7,15}$/;
const HTTP_CONFLICT = 409;

interface LeadFormData {
  name: string;
  phone: string;
  channel: LeadChannel;
}

const DEFAULT_VALUES: LeadFormData = { name: '', phone: '', channel: 'whatsapp' };

/** Alta de contacto desde la bandeja como página propia (Page-level Master-Detail). */
export const NewLeadPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useRBAC();
  const { showSuccess } = useToast();
  const createLead = useCreateLead();
  const [submitError, setSubmitError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canCreate = user?.role ? can(user.role, 'contacts:write') : false;

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t('conversations.newLead.nameRequired')),
        // Se aceptan espacios y guiones al escribir; el servidor recibe solo dígitos.
        phone: z
          .string()
          .transform((value) => value.replace(/[\s-]/g, ''))
          .pipe(z.string().regex(PHONE_PATTERN, t('conversations.newLead.phoneInvalid'))),
        channel: z.enum(LEAD_CHANNELS),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: DEFAULT_VALUES,
  });

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    document.title = t('conversations.newLead.documentTitle', { app: t('common.appName') });
  }, [t]);

  const onSubmit = async (data: z.output<typeof schema>) => {
    setSubmitError('');
    try {
      const contact = await createLead.mutateAsync(data);
      showSuccess(t('conversations.newLead.saved'));
      // Si el contacto ya escribió, su conversación aparece al buscar por teléfono.
      navigate(panelPath.conversations(contact.phone), { replace: true });
    } catch (error) {
      const base = error instanceof ApiError && error.status === HTTP_CONFLICT
        ? t('conversations.newLead.duplicate')
        : t('conversations.newLead.error');
      setSubmitError(withRequestId(base, error, t('errors.requestId')));
    }
  };

  if (!canCreate) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-4`}>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
          {t('conversations.newLead.forbiddenTitle')}
        </h1>
        <p role="alert" className="rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-4 text-sm text-[var(--color-warning-text)]">
          {t('conversations.newLead.forbiddenDesc')}
        </p>
        <BackButton fallback={CONVERSATIONS_PATH} label={t('conversations.detail.backAria')} />
      </div>
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6 pb-20`}>
      <div className="flex items-start gap-3">
        <BackButton fallback={CONVERSATIONS_PATH} label={t('conversations.detail.backAria')} />
        <div className="min-w-0">
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
            {t('conversations.newLead.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('conversations.newLead.subtitle')}</p>
        </div>
      </div>

      <Card className="p-5">
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          {submitError && (
            <p role="alert" className="flex items-start gap-2 rounded-xl bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-text)]">
              <Icon name="TriangleAlert" size={16} className="mt-0.5 shrink-0" />
              <span>{submitError}</span>
            </p>
          )}

          <FormField label={t('conversations.newLead.name')} error={errors.name?.message} required>
            <Input {...register('name')} autoComplete="off" placeholder={t('conversations.newLead.namePlaceholder')} />
          </FormField>

          <FormField label={t('conversations.newLead.phone')} hint={t('conversations.newLead.phoneHint')} error={errors.phone?.message} required>
            <Input {...register('phone')} type="tel" inputMode="tel" autoComplete="off" placeholder={t('conversations.newLead.phonePlaceholder')} />
          </FormField>

          <FormField label={t('conversations.newLead.channel')}>
            <Select {...register('channel')}>
              {LEAD_CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {t(CHANNEL_LABEL[channel])}
                </option>
              ))}
            </Select>
          </FormField>

          <div className="flex flex-col-reverse gap-2 border-t border-[var(--color-border)] pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => navigate(CONVERSATIONS_PATH)} disabled={isSubmitting}>
              <Icon name="X" size={16} />
              <span>{t('conversations.newLead.cancel')}</span>
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting} disabled={isSubmitting}>
              <Icon name="UserPlus" size={16} />
              <span>{isSubmitting ? t('conversations.newLead.saving') : t('conversations.newLead.submit')}</span>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
