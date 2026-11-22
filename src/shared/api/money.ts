import { formatCurrencyCOP, formatMoneyNumber } from '@/shared/i18n';

export interface Money {
  readonly amount: number;
  readonly currency: string;
  readonly formatted: string;
}

export const createMoney = (amount: number, currency: string = 'COP'): Money => {
  return {
    amount,
    currency,
    formatted: currency === 'COP' ? formatCurrencyCOP(amount) : `${currency} ${formatMoneyNumber(amount)}`,
  };
};

export const isMoney = (obj: unknown): obj is Money => {
  return Boolean(
    obj &&
    typeof obj === 'object' &&
    typeof (obj as Money).amount === 'number' &&
    typeof (obj as Money).currency === 'string' &&
    typeof (obj as Money).formatted === 'string'
  );
};
