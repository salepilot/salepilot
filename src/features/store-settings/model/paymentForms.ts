import { z } from 'zod';
import { t } from '@/shared/i18n';
import { BANK_TRANSFER_GROUP, BANK_TRANSFER_REQUIRED_FIELDS } from '../api/storeSettings.constants';
import type { StoreManualPayments } from '../api/useStorePayments';

/** Largo mínimo y máximo que admite el contrato para cada llave de Wompi. */
export const WOMPI_KEY_MIN = 10;
export const WOMPI_KEY_MAX = 128;

/** Los secretos solo viven en el formulario mientras está abierto: nunca en almacenamiento ni en la URL. */
export const wompiFormSchema = () => {
  const key = z
    .string()
    .trim()
    .min(WOMPI_KEY_MIN, t('storeSettings.payments.wompi.errKey', { min: WOMPI_KEY_MIN }))
    .max(WOMPI_KEY_MAX, t('storeSettings.payments.wompi.errKey', { min: WOMPI_KEY_MIN }));
  return z.object({
    publicKey: key,
    privateKey: key,
    eventsSecret: key,
    integritySecret: key,
  });
};

export type WompiFormValues = z.infer<ReturnType<typeof wompiFormSchema>>;

export const WOMPI_EMPTY_VALUES: WompiFormValues = { publicKey: '', privateKey: '', eventsSecret: '', integritySecret: '' };

export const MANUAL_TEXT_MAX = { bankName: 80, accountNumber: 40, holderName: 120, instructions: 500 } as const;

/** Con la transferencia activa, banco, cuenta y titular son obligatorios (el servidor lo vuelve a validar). */
export const manualFormSchema = () => {
  const required = (max: number) => z.string().trim().max(max, t('storeSettings.payments.manual.errLong', { max }));
  const message = t('storeSettings.payments.manual.errRequired');
  return z
    .object({
      bankTransfer: z.object({
        isEnabled: z.boolean(),
        bankName: required(MANUAL_TEXT_MAX.bankName),
        accountNumber: required(MANUAL_TEXT_MAX.accountNumber),
        holderName: required(MANUAL_TEXT_MAX.holderName),
        instructions: required(MANUAL_TEXT_MAX.instructions),
      }),
      cashOnDelivery: z.object({
        isEnabled: z.boolean(),
        instructions: required(MANUAL_TEXT_MAX.instructions),
      }),
    })
    .superRefine((values, context) => {
      if (!values.bankTransfer.isEnabled) return;
      for (const field of BANK_TRANSFER_REQUIRED_FIELDS) {
        if (values.bankTransfer[field] === '') context.addIssue({ code: 'custom', path: [BANK_TRANSFER_GROUP, field], message });
      }
    });
};

export type ManualFormValues = z.infer<ReturnType<typeof manualFormSchema>>;

export const toManualFormValues = (manual: StoreManualPayments): ManualFormValues => manual;
