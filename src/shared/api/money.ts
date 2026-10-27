import { formatCurrencyCOP, formatNumber } from '@/shared/i18n';

export interface Money {
  readonly amount: number;
  readonly currency: string;
  readonly formatted: string;
}

export const createMoney = (amount: number, currency: string = 'COP'): Money => {
  return {
    amount,
    currency,
    formatted: currency === 'COP' ? formatCurrencyCOP(amount) : `${currency} ${formatNumber(amount)}`,
  };
};
