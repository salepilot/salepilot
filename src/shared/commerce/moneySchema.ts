import { z } from 'zod';
import { t } from '@/shared/i18n';
import { isMoneyAmount, parseMoneyInput } from './money';

/**
 * Monto en pesos del contrato: número finito, no negativo y con hasta dos decimales (`multipleOf: 0.01`).
 * El mensaje sale del catálogo i18n en el momento de validar.
 */
export const moneyAmountSchema = z.number().refine(isMoneyAmount, { error: () => t('common.validationMoneyAmount') });

/**
 * Monto escrito en un campo de texto (coma o punto decimal, hasta dos decimales). Valida el texto y entrega el número.
 * Un campo vacío no es válido: los campos opcionales lo resuelven antes (ver `optionalMoneyInputSchema`).
 */
export const moneyInputSchema = z
  .string()
  .transform((text, context) => {
    const amount = parseMoneyInput(text);
    if (amount === null) {
      context.addIssue({ code: 'custom', message: t('common.validationMoneyAmount') });
      return z.NEVER;
    }
    return amount;
  });

/** Igual que `moneyInputSchema`, pero el texto vacío es válido y da `null`. */
export const optionalMoneyInputSchema = z.string().transform((text, context) => {
  if (text.trim() === '') return null;
  const amount = parseMoneyInput(text);
  if (amount === null) {
    context.addIssue({ code: 'custom', message: t('common.validationMoneyAmount') });
    return z.NEVER;
  }
  return amount;
});
