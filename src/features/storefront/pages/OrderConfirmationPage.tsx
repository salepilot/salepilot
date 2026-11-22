import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { OrderSummary } from '@/shared/ui/commerce/organisms/OrderSummary';
import { ErrorState, Skeleton, TextLink } from '@/shared/ui';
import { api, ApiError, type components } from '@/shared/api';
import { useStoreConfig } from '@/shared/commerce';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { orderKeys } from '../hooks/queryKeys';
import { ORDER_POLL_INTERVAL_MS, ORDER_POLL_MAX_UPDATES } from '../hooks/store.constants';
import { CheckoutSellerInfo } from '../components/checkout/CheckoutSellerInfo';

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
    // Tras volver de la pasarela el pago puede seguir pendiente: se consulta de nuevo hasta que el servidor lo resuelva (tope de intentos).
    refetchInterval: (query) => {
      const status = query.state.data?.paymentStatus;
      const isOpen = status === 'pending' || status === 'authorized';
      return isOpen && query.state.dataUpdateCount < ORDER_POLL_MAX_UPDATES ? ORDER_POLL_INTERVAL_MS : false;
    },
  });

  const { data: config } = useStoreConfig();
  // Un pedido que no existe (404) se distingue de un fallo de red o del servidor.
  const isNotFound = error instanceof ApiError && error.status === 404;
  const businessName = config?.businessName || t('storefront.header.title');
  const pageTitle = order
    ? t('storefront.checkout.confirmationThanks')
    : isNotFound
      ? t('storefront.checkout.orderNotFoundTitle')
      : t('storefront.checkout.confirmationLoadError');
  useRouteFocusAndTitle(`${pageTitle} | ${businessName}`, h1Ref);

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
    <div className={`${PAGE_WIDTH_CLASSES.narrow} py-6 sm:py-8`}>
      <div className="space-y-6">
        {isLoading ? (
          <div role="status" aria-busy="true" className="space-y-3">
            <span className="sr-only">{t('common.loading')}</span>
            <Skeleton className="h-9 w-72 max-w-full rounded-lg" />
            <Skeleton className="h-5 w-40 rounded" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : isNotFound ? (
          <>
            <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
              {t('storefront.checkout.orderNotFoundTitle')}
            </h1>
            <p className="text-[var(--color-text-muted)]">{t('storefront.checkout.orderNotFoundDesc')}</p>
            <TextLink to={storePath.home()} standalone trailingIcon="ArrowRight" className="text-sm">
              {t('storefront.checkout.backToStore')}
            </TextLink>
          </>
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
              {order.estimatedDelivery ? (
                <p className="text-sm text-[var(--color-text-muted)]">{t('storefront.checkout.estimatedDeliveryLine', { value: order.estimatedDelivery })}</p>
              ) : null}
            </div>

            <OrderSummary
              items={order.items}
              taxAmountCop={order.taxAmountCop}
              shippingCostCop={order.shippingCostCop}
              discountCop={order.discountCop}
              couponCode={order.couponCode ?? null}
              totalCop={order.totalCop}
              paymentStatusLabel={paymentLabel(order.paymentStatus)}
              shippingAddress={order.shippingAddress}
            />

            <CheckoutSellerInfo config={config} />

            <TextLink to={storePath.home()} standalone trailingIcon="ArrowRight" className="text-sm">
              {t('storefront.checkout.backToStore')}
            </TextLink>
          </>
        )}
      </div>
    </div>
  );
};
