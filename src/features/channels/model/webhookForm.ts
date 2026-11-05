import { z } from 'zod';
import { t } from '@/shared/i18n';
import { WEBHOOK_SECRET_MAX, WEBHOOK_SECRET_MIN, WEBHOOK_URL_MAX } from '../channels.constants';

const isHttpsUrl = (value: string): boolean => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

/** El secreto vive solo en el formulario mientras está abierto: nunca en almacenamiento ni en la URL. */
export const webhookFormSchema = () =>
  z.object({
    url: z
      .string()
      .trim()
      .max(WEBHOOK_URL_MAX, t('settings.webhook.errUrl'))
      .refine(isHttpsUrl, t('settings.webhook.errUrl')),
    signingSecret: z
      .string()
      .min(WEBHOOK_SECRET_MIN, t('settings.webhook.errSecret', { min: WEBHOOK_SECRET_MIN }))
      .max(WEBHOOK_SECRET_MAX, t('settings.webhook.errSecret', { min: WEBHOOK_SECRET_MIN })),
  });

export type WebhookFormValues = z.infer<ReturnType<typeof webhookFormSchema>>;
