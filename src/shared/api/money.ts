import { formatCOP } from '@/shared/lib/formatters';

export interface Money {
  readonly amount: number;
  readonly currency: string;
  readonly formatted: string;
}

export const createMoney = (amount: number, currency: string = 'COP'): Money => {
  return {
    amount,
    currency,
    formatted: currency === 'COP' ? formatCOP(amount) : `${currency} ${amount.toLocaleString('es-CO')}`,
  };
};
