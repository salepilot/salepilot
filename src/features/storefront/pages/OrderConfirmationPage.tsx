import React, { useEffect, useRef } from 'react';
import { storePath } from '@/shared/navigation';
import { useLocation, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { OrderSummary } from '@/shared/ui/commerce/organisms/OrderSummary';
import { ErrorState, Skeleton, TextLink } from '@/shared/ui';
import { api, ApiError, type components } from '@/shared/api';
import { useStoreConfig } from '@/shared/commerce';
import { useRouteFocusAndTitle } from '@/shared/hooks/useRouteFocusAndTitle';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { orderKeys } from '../hooks/queryKeys';

type PaymentStatus = components['schemas']['Order']['paymentStatus'];

/** Número que deja el checkout al llegar aquí, por si el detalle no se puede abrir. */
const placedStateSchema = z.object({ orderNumber: z.string().min(1) });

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

  const { data: config } = useStoreConfig();
  // Un pedido que no existe (404) o que este dispositivo no puede ver (401) se distingue de un fallo de red.
  const isNotFound = error instanceof ApiError && error.status === 404;
  const isWithoutSession = error instanceof ApiError && error.status === 401;
  const isUnavailable = isNotFound || isWithoutSession;
  const placed = placedStateSchema.safeParse(useLocation().state);
  const unavailableTitle = placed.success
    ? t('storefront.checkout.orderPlacedTitle')
    : isWithoutSession
      ? t('storefront.checkout.orderSessionMissingTitle')
      : t('storefront.checkout.orderNotFoundTitle');
  const businessName = config?.businessName || t('storefront.header.title');
  const pageTitle = order
    ? t('storefront.checkout.confirmationThanks')
    : isUnavailable
      ? unavailableTitle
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
            <Skeleton className="h-9 w-72 max-w-full rounded-lg" />
            <Skeleton className="h-5 w-40 rounded" />
            <Skeleton className="h-32 w-full rounded-xl" />
          </div>
        ) : isUnavailable ? (
          <>
            <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
              {unavailableTitle}
            </h1>
            {placed.success && (
              <p className="text-lg text-[var(--color-text-muted)]">
                {t('storefront.checkout.orderNumber', { number: placed.data.orderNumber })}
              </p>
            )}
            <p className="text-[var(--color-text-muted)]">
              {placed.success
                ? t('storefront.checkout.confirmationKeepNote')
                : isWithoutSession
                  ? t('storefront.checkout.orderSessionMissingDesc')
                  : t('storefront.checkout.orderNotFoundDesc')}
            </p>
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
              <p className="text-sm text-[var(--color-text-muted)]">{t('storefront.checkout.confirmationKeepNote')}</p>
            </div>

            <OrderSummary
              items={order.items}
              taxAmountCop={order.taxAmountCop}
              shippingCostCop={order.shippingCostCop}
              totalCop={order.totalCop}
              paymentStatusLabel={paymentLabel(order.paymentStatus)}
              shippingAddress={order.shippingAddress}
            />

            <TextLink to={storePath.home()} standalone trailingIcon="ArrowRight" className="text-sm">
              {t('storefront.checkout.backToStore')}
            </TextLink>
          </>
        )}
      </div>
    </div>
  );
};
