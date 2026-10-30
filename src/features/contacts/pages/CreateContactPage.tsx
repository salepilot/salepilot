import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { ApiError, withRequestId } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import { BackButton, Button, Card, FormField, Icon, Input, Select } from '@/shared/ui';
import { useCreateContact } from '../api/useContactMutations';
import {
  CONTACT_CHANNELS,
  CONTACT_CHANNEL_LABEL,
  CONTACT_FORM_FIELDS,
  CONTACTS_PATH,
  contactDetailPath,
} from '../api/contacts.constants';

const PHONE_PATTERN = /^\+?\d{7,15}$/;
const HTTP_CONFLICT = 409;

interface ContactFormData {
  name: string;
  phone: string;
  email: string;
  channel: (typeof CONTACT_CHANNELS)[number];
}

const DEFAULT_VALUES: ContactFormData = {
  name: '',
  phone: '',
  email: '',
  channel: 'whatsapp',
};

/** Alta de contacto como página propia (Page-level Master-Detail). */
export const CreateContactPage = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useSession();
  const createContact = useCreateContact();
  const [submitError, setSubmitError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const canCreate = can(user?.role, 'contacts:write');

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(2, t('contacts.create.nameRequired')),
        phone: z
          .string()
          .transform((value) => value.replace(/[\s-]/g, ''))
          .pipe(z.string().regex(PHONE_PATTERN, t('contacts.create.phoneInvalid'))),
        email: z.union([z.literal(''), z.string().trim().email(t('contacts.create.emailInvalid'))]),
        channel: z.enum(CONTACT_CHANNELS),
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
    document.title = t('contacts.create.documentTitle', { app: t('common.appName') });
  }, [t]);

  const onSubmit = async (data: z.output<typeof schema>) => {
    setSubmitError('');
    try {
      const contact = await createContact.mutateAsync({
        name: data.name,
        phone: data.phone,
        ...(data.email ? { email: data.email } : {}),
        channel: data.channel,
      });
      navigate(contactDetailPath(contact.id), { replace: true });
    } catch (error) {
      const base = error instanceof ApiError && error.status === HTTP_CONFLICT
        ? t('contacts.create.duplicate')
        : t('contacts.create.error');
      setSubmitError(withRequestId(base, error, t('errors.requestId')));
    }
  };

  if (!canCreate) {
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-4`}>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
          {t('contacts.create.forbiddenTitle')}
        </h1>
        <p role="alert" className="rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-4 text-sm text-[var(--color-warning-text)]">
          {t('contacts.create.forbiddenDesc')}
        </p>
        <BackButton fallback={CONTACTS_PATH} label={t('contacts.create.backAria')} />
      </div>
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} space-y-6 pb-20`}>
      <div className="flex items-start gap-3">
        <BackButton fallback={CONTACTS_PATH} label={t('contacts.create.backAria')} />
        <div className="min-w-0">
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
            {t('contacts.create.title')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('contacts.create.subtitle')}</p>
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

          <FormField label={t('contacts.create.name')} error={errors.name?.message} required>
            <Input {...register(CONTACT_FORM_FIELDS.name)} autoComplete="off" placeholder={t('contacts.create.namePlaceholder')} />
          </FormField>

          <FormField label={t('contacts.create.phone')} hint={t('contacts.create.phoneHint')} error={errors.phone?.message} required>
            <Input {...register(CONTACT_FORM_FIELDS.phone)} type="tel" inputMode="tel" autoComplete="off" placeholder={t('contacts.create.phonePlaceholder')} />
          </FormField>

          <FormField label={t('contacts.create.email')} error={errors.email?.message}>
            <Input {...register(CONTACT_FORM_FIELDS.email)} type="email" autoComplete="off" placeholder={t('contacts.create.emailPlaceholder')} />
          </FormField>

          <FormField label={t('contacts.create.channel')}>
            <Select {...register(CONTACT_FORM_FIELDS.channel)}>
              {CONTACT_CHANNELS.map((channel) => (
                <option key={channel} value={channel}>
                  {t(CONTACT_CHANNEL_LABEL[channel] ?? 'contacts.channel.webchat')}
                </option>
              ))}
            </Select>
          </FormField>

          <div className="flex flex-col-reverse gap-2 border-t border-[var(--color-border)] pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => navigate(CONTACTS_PATH)} disabled={isSubmitting}>
              <Icon name="X" size={16} />
              <span>{t('contacts.create.cancel')}</span>
            </Button>
            <Button type="submit" variant="primary" isLoading={isSubmitting} disabled={isSubmitting}>
              <Icon name="UserPlus" size={16} />
              <span>{isSubmitting ? t('contacts.create.saving') : t('contacts.create.submit')}</span>
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};
