import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { ErrorState, Skeleton } from '@/shared/ui';
import { api, type components } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';
import { orderKeys } from '../hooks/queryKeys';

type PaymentStatus = components['schemas']['Order']['paymentStatus'];

export const OrderConfirmationPage: React.FC = () => {
  const { t } = useTranslation();
  const { id = '' } = useParams<{ id: string }>();
  const h1Ref = useRef<HTMLHeadingElement>(null);

  const { data: order, isLoading, error, refetch } = useQuery({
    queryKey: orderKeys.detail(id),
    queryFn: async () => {
      const { data } = await api.GET('/store/orders/{id}', { params: { path: { id } } });
      return data;
    },
    enabled: !!id,
  });

  useEffect(() => {
    h1Ref.current?.focus();
  }, [order, isLoading]);

  const paymentLabel = (status: PaymentStatus): string => {
    switch (status) {
      case 'paid':
        return t('storefront.checkout.paymentPaid');
      case 'pending':
      case 'authorized':
        return t('storefront.checkout.paymentPending');
      case 'pay_on_delivery':
        return t('storefront.checkout.paymentOnDelivery');
      default:
        return t('storefront.checkout.paymentOther', { status });
    }
  };

  return (
    <CheckoutLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        {isLoading ? (
          <div role="status" aria-busy="true" className="space-y-3">
            <Skeleton className="h-9 w-72 max-w-full rounded-lg" />
            <Skeleton className="h-5 w-40 rounded" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : error || !order ? (
          <>
            <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
              {t('storefront.checkout.confirmationLoadError')}
            </h1>
            <ErrorState error={error} onRetry={() => void refetch()} />
          </>
        ) : (
          <>
            <div className="space-y-1">
              <h1 ref={h1Ref} tabIndex={-1} className="text-3xl font-bold text-[var(--color-text)] outline-none">
                {t('storefront.checkout.confirmationThanks')}
              </h1>
              <p className="text-lg text-[var(--color-text-muted)]">
                {t('storefront.checkout.orderNumber', { number: order.orderNumber })}
              </p>
              <p className="text-sm text-[var(--color-text-muted)]">{t('storefront.checkout.confirmationEmailNote')}</p>
            </div>

            <section aria-labelledby="order-items" className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-3">
              <h2 id="order-items" className="font-bold text-[var(--color-text)]">
                {t('storefront.checkout.confirmationItems')}
              </h2>
              <ul className="divide-y divide-[var(--color-border)] text-sm">
                {order.items.map((item) => (
                  <li key={item.id} className="flex justify-between gap-3 py-2">
                    <span className="min-w-0 truncate">
                      {item.name}{' '}
                      <span className="text-[var(--color-text-muted)]">{t('storefront.checkout.summaryQuantity', { count: item.quantity })}</span>
                    </span>
                    <span className="font-semibold shrink-0">{formatCurrencyCOP(item.totalPriceCop)}</span>
                  </li>
                ))}
              </ul>
              <dl className="space-y-1 text-sm border-t border-[var(--color-border)] pt-3">
                <div className="flex justify-between">
                  <dt className="text-[var(--color-text-muted)]">{t('storefront.checkout.summaryTaxes')}</dt>
                  <dd>{formatCurrencyCOP(order.taxAmountCop)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[var(--color-text-muted)]">{t('storefront.checkout.summaryShipping')}</dt>
                  <dd>{formatCurrencyCOP(order.shippingCostCop)}</dd>
                </div>
                <div className="flex justify-between text-base font-bold">
                  <dt>{t('storefront.checkout.summaryTotal')}</dt>
                  <dd>{formatCurrencyCOP(order.totalCop)}</dd>
                </div>
              </dl>
            </section>

            <section className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 space-y-2 text-sm">
              <p>
                <span className="font-semibold">{t('storefront.checkout.confirmationStatus')}: </span>
                {paymentLabel(order.paymentStatus)}
              </p>
              <p>
                <span className="font-semibold">{t('storefront.checkout.confirmationAddress')}: </span>
                {order.shippingAddress.addressLine}, {order.shippingAddress.city}, {order.shippingAddress.department}
              </p>
            </section>

            <Link to={storePath.home()} className="inline-flex min-h-[44px] items-center underline text-[var(--color-primary)] text-sm">
              {t('storefront.checkout.backToStore')}
            </Link>
          </>
        )}
      </div>
    </CheckoutLayout>
  );
};
