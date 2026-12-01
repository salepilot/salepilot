import { z } from 'zod';
import { t } from '@/shared/i18n';
import type { StoreDeliveryOption, StoreDeliveryOptionsInput } from '../api/useDeliveryOptions';

/** Límites del contrato (`StoreDeliveryOptionsInput`); el servidor vuelve a validar. */
export const DELIVERY_LIMITS = { options: 5, nameMax: 80, daysMax: 60, costMaxCop: 100_000_000 } as const;

const DIGITS_ONLY = /^\d+$/;

const optionSchema = () =>
  z.object({
    id: z.string().optional(),
    name: z
      .string()
      .trim()
      .min(1, t('storeSettings.deliveryOptions.errName', { max: DELIVERY_LIMITS.nameMax }))
      .max(DELIVERY_LIMITS.nameMax, t('storeSettings.deliveryOptions.errName', { max: DELIVERY_LIMITS.nameMax })),
    cost: z
      .string()
      .trim()
      .refine((raw) => DIGITS_ONLY.test(raw) && Number(raw) <= DELIVERY_LIMITS.costMaxCop, t('storeSettings.deliveryOptions.errCost', { max: DELIVERY_LIMITS.costMaxCop })),
    estimatedDays: z
      .string()
      .trim()
      .min(1, t('storeSettings.deliveryOptions.errDays', { max: DELIVERY_LIMITS.daysMax }))
      .max(DELIVERY_LIMITS.daysMax, t('storeSettings.deliveryOptions.errDays', { max: DELIVERY_LIMITS.daysMax })),
    isEnabled: z.boolean(),
  });

export const deliveryOptionsFormSchema = () => z.object({ items: z.array(optionSchema()).max(DELIVERY_LIMITS.options) });

export type DeliveryOptionsFormValues = z.infer<ReturnType<typeof deliveryOptionsFormSchema>>;

export const toDeliveryFormValues = (options: readonly StoreDeliveryOption[]): DeliveryOptionsFormValues => ({
  items: options.map((option) => ({
    id: option.id,
    name: option.name,
    cost: String(option.costCop),
    estimatedDays: option.estimatedDays,
    isEnabled: option.isEnabled,
  })),
});

export const toDeliveryInput = (values: DeliveryOptionsFormValues): StoreDeliveryOptionsInput => ({
  items: values.items.map((item) => ({
    ...(item.id ? { id: item.id } : {}),
    name: item.name,
    costCop: Number(item.cost),
    estimatedDays: item.estimatedDays,
    isEnabled: item.isEnabled,
  })),
});

export const EMPTY_DELIVERY_OPTION: DeliveryOptionsFormValues['items'][number] = { name: '', cost: '0', estimatedDays: '', isEnabled: true };
