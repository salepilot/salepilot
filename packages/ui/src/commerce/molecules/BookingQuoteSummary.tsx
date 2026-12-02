import React from 'react';
import { useTranslation } from '../../i18n/index';
import { MoneyText } from '../../molecules/MoneyText';

type PaymentMode = 'none' | 'online' | 'deposit' | 'on_site';

interface BookingQuoteSummaryProps {
  totalCop: number;
  /** Lo que se paga en línea al reservar. */
  depositCop: number;
  /** Lo que se paga en el lugar. */
  balanceCop: number;
  paymentMode: PaymentMode;
  depositPercent: number | null;
  className?: string;
}

/**
 * Lo que se cobra al reservar, tal como lo calculó el servidor: total con impuestos, lo que se paga ahora y lo que
 * se paga en el lugar. Totales legales siempre exactos (`MoneyText mode="exact"`), sin cargos ocultos.
 */
export const BookingQuoteSummary: React.FC<BookingQuoteSummaryProps> = ({ totalCop, depositCop, balanceCop, paymentMode, depositPercent, className = '' }) => {
  const { t } = useTranslation();
  const note =
    paymentMode === 'online'
      ? t('storefront.booking.noteOnline')
      : paymentMode === 'deposit'
        ? t('storefront.booking.noteDeposit', { percent: depositPercent ?? 0 })
        : paymentMode === 'on_site'
          ? t('storefront.booking.noteOnSite')
          : t('storefront.booking.noteNone');

  return (
    <section aria-label={t('storefront.booking.summary')} className={`space-y-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4 ${className}`}>
      <dl className="space-y-1.5">
        <div className="flex items-baseline justify-between gap-3">
          <dt className="text-sm font-semibold text-[var(--color-text)]">{t('storefront.booking.total')}</dt>
          <dd>
            <MoneyText amount={totalCop} mode="exact" size="lg" className="font-bold text-[var(--color-text)]" />
          </dd>
        </div>
        {depositCop > 0 && (
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-sm text-[var(--color-text-muted)]">{t('storefront.booking.payNow')}</dt>
            <dd>
              <MoneyText amount={depositCop} mode="exact" size="md" className="font-semibold text-[var(--color-text)]" />
            </dd>
          </div>
        )}
        {balanceCop > 0 && (
          <div className="flex items-baseline justify-between gap-3">
            <dt className="text-sm text-[var(--color-text-muted)]">{t('storefront.booking.payOnSite')}</dt>
            <dd>
              <MoneyText amount={balanceCop} mode="exact" size="md" className="font-semibold text-[var(--color-text)]" />
            </dd>
          </div>
        )}
      </dl>
      <p className="text-xs text-[var(--color-text-muted)]">{note}</p>
    </section>
  );
};
