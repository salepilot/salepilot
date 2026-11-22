import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ApiError, withRequestId } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { Input } from '../atoms/Input';
import { Select } from '../atoms/Select';
import { FormField } from '../molecules/FormField';
import { FormAlert } from '../molecules/FormAlert';
import { UnsavedChangesGuard } from './UnsavedChangesGuard';
import {
  CONTACT_DUPLICATE_STATUS,
  CONTACT_NAME_MIN_LENGTH,
  CONTACT_PHONE_PATTERN,
  CONTACT_REGISTRATION_CHANNELS,
  CONTACT_REGISTRATION_CHANNEL_LABEL,
  CONTACT_REGISTRATION_DEFAULTS,
  type ContactRegistrationData,
} from './contactRegistration.constants';

export interface ContactRegistrationFormProps<TResult> {
  /**
   * Registra el contacto. Si rechaza, el formulario muestra el error (teléfono repetido o fallo con
   * requestId) y conserva lo escrito; si resuelve, entrega el resultado a `onRegistered`.
   */
  onRegister: (data: ContactRegistrationData) => Promise<TResult>;
  /**
   * Se llama tras registrar, con la guarda de cambios ya liberada (así la navegación no se bloquea).
   * Aquí la pantalla avisa del éxito y decide a dónde ir.
   */
  onRegistered: (result: TResult) => void;
  /** Salida sin guardar (la guarda de cambios pendientes ya protege lo escrito). */
  onCancel: () => void;
}

/**
 * Alta única de contacto (Contactos y bandeja de conversaciones): RHF + Zod, guarda de cambios sin
 * guardar, un solo verbo («Registrar contacto») y errores claros en español. No conoce el contrato de la
 * API: quien lo usa aporta `onRegister` y la invalidación de sus consultas.
 */
export function ContactRegistrationForm<TResult>({ onRegister, onRegistered, onCancel }: ContactRegistrationFormProps<TResult>) {
  const { t } = useTranslation();
  const [submitError, setSubmitError] = useState('');
  const [registered, setRegistered] = useState<{ result: TResult } | null>(null);

  const schema = useMemo(
    () =>
      z.object({
        name: z.string().trim().min(CONTACT_NAME_MIN_LENGTH, t('ui.contactForm.nameRequired')),
        // Se aceptan espacios y guiones al escribir; el servidor recibe solo dígitos.
        phone: z
          .string()
          .transform((value) => value.replace(/[\s-]/g, ''))
          .pipe(z.string().regex(CONTACT_PHONE_PATTERN, t('ui.contactForm.phoneInvalid'))),
        email: z.union([z.literal(''), z.string().trim().email(t('ui.contactForm.emailInvalid'))]),
        channel: z.enum(CONTACT_REGISTRATION_CHANNELS),
      }),
    [t],
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<z.input<typeof schema>, unknown, z.output<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: CONTACT_REGISTRATION_DEFAULTS,
  });

  const onSubmit = async (data: z.output<typeof schema>) => {
    setSubmitError('');
    try {
      const result = await onRegister({
        name: data.name,
        phone: data.phone,
        ...(data.email ? { email: data.email } : {}),
        channel: data.channel,
      });
      setRegistered({ result });
    } catch (error) {
      const base =
        error instanceof ApiError && error.status === CONTACT_DUPLICATE_STATUS
          ? t('ui.contactForm.duplicate')
          : t('ui.contactForm.error');
      setSubmitError(withRequestId(base, error, t('errors.requestId')));
    }
  };

  // La navegación ocurre en un efecto: así la guarda ya ve el formulario sin cambios pendientes.
  useEffect(() => {
    if (registered) onRegistered(registered.result);
    // Solo reacciona al registro; `onRegistered` puede cambiar de identidad en cada render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [registered]);

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      <UnsavedChangesGuard isDirty={isDirty && registered === null} onDiscard={onCancel} showBanner={false} />
      {submitError && <FormAlert message={submitError} />}

      <FormField label={t('ui.contactForm.name')} error={errors.name?.message} required>
        <Input {...register('name')} autoComplete="off" placeholder={t('ui.contactForm.namePlaceholder')} />
      </FormField>

      <FormField label={t('ui.contactForm.phone')} hint={t('ui.contactForm.phoneHint')} error={errors.phone?.message} required>
        <Input {...register('phone')} type="tel" inputMode="tel" autoComplete="off" placeholder={t('ui.contactForm.phonePlaceholder')} />
      </FormField>

      <FormField label={t('ui.contactForm.email')} error={errors.email?.message}>
        <Input {...register('email')} type="email" autoComplete="off" placeholder={t('ui.contactForm.emailPlaceholder')} />
      </FormField>

      <FormField label={t('ui.contactForm.channel')}>
        <Select {...register('channel')}>
          {CONTACT_REGISTRATION_CHANNELS.map((channel) => (
            <option key={channel} value={channel}>
              {t(CONTACT_REGISTRATION_CHANNEL_LABEL[channel])}
            </option>
          ))}
        </Select>
      </FormField>

      <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          <Icon name="X" size={16} />
          <span>{t('ui.contactForm.cancel')}</span>
        </Button>
        <Button type="submit" variant="primary" isLoading={isSubmitting} disabled={isSubmitting}>
          <Icon name="UserPlus" size={16} />
          <span>{isSubmitting ? t('ui.contactForm.saving') : t('ui.contactForm.submit')}</span>
        </Button>
      </div>
    </form>
  );
}
