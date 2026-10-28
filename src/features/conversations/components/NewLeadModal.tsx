import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button, Dialog, FormField, Input, Select } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { ApiError } from '@/shared/api';
import { withRequestId } from '@/shared/api/errors';
import { LEAD_CHANNELS, CHANNEL_LABEL, type LeadChannel } from '../api/conversations.constants';
import type { CreateLeadInput } from '../api/useCreateLead';

const PHONE_PATTERN = /^\+?\d{7,15}$/;
const HTTP_CONFLICT = 409;

interface LeadFormData {
  name: string;
  phone: string;
  channel: LeadChannel;
}

const DEFAULT_VALUES: LeadFormData = { name: '', phone: '', channel: 'whatsapp' };

interface NewLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Guarda el contacto en el servidor; rechaza con el error de la API si falla. */
  onCreate: (input: CreateLeadInput) => Promise<void>;
}

export const NewLeadModal: React.FC<NewLeadModalProps> = ({ isOpen, onClose, onCreate }) => {
  const { t } = useTranslation();
  const [submitError, setSubmitError] = useState<string | null>(null);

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

  const onSubmit = async (data: LeadFormData) => {
    setSubmitError(null);
    try {
      await onCreate(data);
      onClose();
    } catch (error) {
      const base =
        error instanceof ApiError && error.status === HTTP_CONFLICT ? t('conversations.newLead.duplicate') : t('conversations.newLead.error');
      setSubmitError(withRequestId(base, error, t('errors.requestId')));
    }
  };

  return (
    <Dialog isOpen={isOpen} onClose={onClose} maxWidth="md" title={t('conversations.newLead.title')} description={t('conversations.newLead.subtitle')}>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {submitError && (
          <p role="alert" className="p-3 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] text-xs rounded-xl">
            {submitError}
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

        <div className="flex justify-end gap-2 pt-2 border-t border-[var(--color-border)]">
          <Button variant="outline" type="button" onClick={onClose} disabled={isSubmitting}>
            {t('conversations.newLead.cancel')}
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? t('conversations.newLead.saving') : t('conversations.newLead.submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
};
