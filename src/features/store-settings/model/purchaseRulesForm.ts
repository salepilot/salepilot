import { z } from 'zod';
import { t } from '@/shared/i18n';
import { moneyToInput, parseMoneyInput } from '@/shared/commerce/money';
import type { StorePurchaseRules } from '../api/usePurchaseRules';

/** Tope de cada monto, en pesos (PROPUESTA ajustable; el servidor vuelve a validar). */
export const PURCHASE_RULE_MAX_COP = 100_000_000;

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
        const amount = parseMoneyInput(raw);
        if (amount === null || amount <= 0 || amount > PURCHASE_RULE_MAX_COP) {
          context.addIssue({ code: 'custom', path: [field], message: t('storeSettings.purchaseRules.errAmount', { max: PURCHASE_RULE_MAX_COP }) });
          return null;
        }
        return amount;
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
  freeShippingFromCop: rules.freeShippingFromCop === null ? '' : moneyToInput(rules.freeShippingFromCop),
  minimumEnabled: rules.minimumOrderCop !== null,
  minimumOrderCop: rules.minimumOrderCop === null ? '' : moneyToInput(rules.minimumOrderCop),
});

export const toPurchaseRules = (values: PurchaseRulesFormValues): StorePurchaseRules => ({
  freeShippingFromCop: values.freeShippingEnabled ? parseMoneyInput(values.freeShippingFromCop) ?? 0 : null,
  minimumOrderCop: values.minimumEnabled ? parseMoneyInput(values.minimumOrderCop) ?? 0 : null,
});
