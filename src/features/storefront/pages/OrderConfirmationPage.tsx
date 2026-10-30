import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { CheckoutLayout } from '@/shared/ui/commerce/templates/CheckoutLayout';
import { OrderSummary } from '@/shared/ui/commerce/organisms/OrderSummary';
import { ErrorState, Skeleton } from '@/shared/ui';
import { api, type components } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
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
    h1Ref.current?.focus({ preventScroll: true });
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

            <OrderSummary
              items={order.items}
              taxAmountCop={order.taxAmountCop}
              shippingCostCop={order.shippingCostCop}
              totalCop={order.totalCop}
              paymentStatusLabel={paymentLabel(order.paymentStatus)}
              shippingAddress={order.shippingAddress}
            />

            <Link to={storePath.home()} className="inline-flex min-h-[44px] items-center underline text-[var(--color-primary)] text-sm">
              {t('storefront.checkout.backToStore')}
            </Link>
          </>
        )}
      </div>
    </CheckoutLayout>
  );
};
