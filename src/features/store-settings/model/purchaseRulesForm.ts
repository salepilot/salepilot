import { z } from 'zod';
import { t } from '@/shared/i18n';
import type { StorePurchaseRules } from '../api/usePurchaseRules';

/** Tope de cada monto, en pesos (PROPUESTA ajustable; el servidor vuelve a validar). */
export const PURCHASE_RULE_MAX_COP = 100_000_000;

const DIGITS_ONLY = /^\d+$/;
/** Campo sobre el que se informa la relación entre ambas reglas. */
const FREE_SHIPPING_FIELD = 'freeShippingFromCop';

/** Cada regla es un interruptor más un monto escrito: apagada equivale a «sin regla» (null en el contrato). */
export const purchaseRulesFormSchema = () =>
  z
    .object({
      freeShippingEnabled: z.boolean(),
      freeShippingFromCop: z.string().trim(),
      minimumEnabled: z.boolean(),
      minimumOrderCop: z.string().trim(),
    })
    .superRefine((values, context) => {
      const check = (enabled: boolean, field: 'freeShippingFromCop' | 'minimumOrderCop') => {
        if (!enabled) return null;
        const raw = values[field];
        if (!DIGITS_ONLY.test(raw) || Number(raw) <= 0 || Number(raw) > PURCHASE_RULE_MAX_COP) {
          context.addIssue({ code: 'custom', path: [field], message: t('storeSettings.purchaseRules.errAmount', { max: PURCHASE_RULE_MAX_COP }) });
          return null;
        }
        return Number(raw);
      };
      const free = check(values.freeShippingEnabled, 'freeShippingFromCop');
      const minimum = check(values.minimumEnabled, 'minimumOrderCop');
      if (free !== null && minimum !== null && free < minimum) {
        context.addIssue({ code: 'custom', path: [FREE_SHIPPING_FIELD], message: t('storeSettings.purchaseRules.errFreeBelowMinimum') });
      }
    });

export type PurchaseRulesFormValues = z.infer<ReturnType<typeof purchaseRulesFormSchema>>;

export const toPurchaseRulesFormValues = (rules: StorePurchaseRules): PurchaseRulesFormValues => ({
  freeShippingEnabled: rules.freeShippingFromCop !== null,
  freeShippingFromCop: rules.freeShippingFromCop === null ? '' : String(rules.freeShippingFromCop),
  minimumEnabled: rules.minimumOrderCop !== null,
  minimumOrderCop: rules.minimumOrderCop === null ? '' : String(rules.minimumOrderCop),
});

export const toPurchaseRules = (values: PurchaseRulesFormValues): StorePurchaseRules => ({
  freeShippingFromCop: values.freeShippingEnabled ? Number(values.freeShippingFromCop) : null,
  minimumOrderCop: values.minimumEnabled ? Number(values.minimumOrderCop) : null,
});
