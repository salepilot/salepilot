import React, { useEffect, useState } from 'react';
import { panelPath, useBackNavigation, usePageTitle } from '@/shared/navigation';
import { useParams } from 'react-router-dom';
import { useRBAC } from '@/shared/entitlements';
import { Card, Skeleton, Icon, DetailHeader, DetailStateView, classifyDetailState, LinkButton, MoneyText } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { formatDate } from '@/shared/i18n/formatters';
import { useOrder } from '../api/useOrders';
import { OrderStatusBadge, PaymentStatusBadge, OrderStatusAction, OrderTimeline, OrderShipmentCard, OrderInvoiceCard, OrderRefundCard, PaymentAlertBanner } from '../components';
import { PAYMENT_METHOD_LABEL } from '../api/orderLabels.constants';
import { ORDERS_PATH } from './orders.paths';

export const OrderDetail: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { previous } = useBackNavigation();
  const { data: order, isLoading, error, refetch } = useOrder(id);

  // El pedido se abre desde la lista y, desde esta sesión, también desde el chat del cliente.
  // El retorno es el historial; la etiqueta solo describe el origen real.
  const cameFromConversation = previous?.pathname.startsWith(`${panelPath.conversations()}/`) ?? false;
  const backLabel = cameFromConversation ? t('ordersUi.detail.backToConversation') : t('ordersUi.detail.backAria');
  const [heading, setHeading] = useState<HTMLHeadingElement | null>(null);
  const canSeeFullPii = useRBAC().checkPermission('see_full_pii').allowed;

  useEffect(() => {
    heading?.focus({ preventScroll: true });
  }, [order?.id, heading]);

  /** Título propio por pedido: la ruta dinámica no está en el mapa de títulos. */
  usePageTitle(order?.orderNumber ? t('ordersUi.detail.documentTitle', { number: order.orderNumber, app: t('common.appName') }) : null);

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className={`${PAGE_WIDTH_CLASSES.detail} space-y-6`}>
        <span className="sr-only">{t('common.loading')}</span>
        <DetailHeader isLoading title="" backFallback={ORDERS_PATH} backLabel={backLabel} />
        <div className={RESPONSIVE_GRID.split}>
          <div className="space-y-6 lg:col-span-2">
            <Card className="space-y-4 p-5">
              <Skeleton className="h-5 w-40" />
              <div className={RESPONSIVE_GRID.form}>
                <div className="space-y-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-32" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-28" />
                </div>
                <Skeleton className="h-20 w-full rounded-xl sm:col-span-2" />
              </div>
            </Card>

            <Card className="space-y-4 p-5">
              <Skeleton className="h-5 w-44" />
              <div className="space-y-4">
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-4 w-2/3 max-w-xs" />
                      <Skeleton className="h-3 w-1/2 max-w-40" />
                    </div>
                    <Skeleton className="h-4 w-16 shrink-0" />
                  </div>
                ))}
              </div>
              <Skeleton className="h-28 w-full rounded-xl" />
            </Card>

            <Card className="space-y-3 p-5">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </Card>
          </div>

          <div className="space-y-6">
            <Card className="space-y-3 p-5">
              <Skeleton className="h-5 w-36" />
              <div className="space-y-3">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-28" />
              </div>
            </Card>

            <Card className="space-y-3 p-5">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </Card>

            <Card className="space-y-3 p-5">
              <Skeleton className="h-5 w-28" />
              <Skeleton className="h-10 w-full rounded-xl" />
            </Card>
          </div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    const state = classifyDetailState(error, Boolean(order));
    const isNotFound = state === 'notFound';
    return (
      <DetailStateView
        state={state}
        title={isNotFound ? t('ordersUi.detail.notFoundTitle') : t('ordersUi.detail.loadErrorTitle')}
        message={isNotFound ? t('ordersUi.detail.notFoundDesc') : t('ordersUi.detail.loadErrorDesc')}
        backFallback={ORDERS_PATH}
        backLabel={backLabel}
        headingRef={setHeading}
        error={error}
        onRetry={() => void refetch()}
        className={PAGE_WIDTH_CLASSES.detail}
      />
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-20`}>
      <DetailHeader
        headingRef={setHeading}
        title={t('ordersUi.detail.title', { number: order.orderNumber })}
        backFallback={ORDERS_PATH}
        backLabel={backLabel}
        badges={
          <>
            <OrderStatusBadge status={order.orderStatus} />
            <PaymentStatusBadge status={order.paymentStatus} />
          </>
        }
        subtitle={t('ordersUi.detail.registered', { date: formatDate(order.createdAt) })}
        actions={
          order.conversationId && (
            <LinkButton to={panelPath.conversation(order.conversationId)} variant="secondary" size="md" className="text-sm">
              <Icon name="MessageSquare" size={16} />
              <span>{t('ordersUi.detail.viewConversation')}</span>
            </LinkButton>
          )
        }
      />

      <PaymentAlertBanner order={order} />

      <div className={RESPONSIVE_GRID.split}>
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 pb-2">
              <Icon name="MapPin" size={18} className="text-[var(--color-primary)]" />
              <span>{t('ordersUi.detail.customerSection')}</span>
            </h2>
            <div className={`${RESPONSIVE_GRID.form} text-sm`}>
              <div>
                <span className="text-xs text-[var(--color-text-subtle)] block font-medium">{t('ordersUi.detail.customer')}</span>
                <span className="font-semibold text-[var(--color-text)]">{order.customerName}</span>
              </div>
              {order.customerPhone && (
                <div>
                  <span className="text-xs text-[var(--color-text-subtle)] block font-medium">{t('ordersUi.detail.phone')}</span>
                  <MaskedValue value={order.customerPhone} type="phone" revealable={canSeeFullPii} />
                </div>
              )}
              <div className="sm:col-span-2 bg-[var(--color-surface-subtle)] p-3 rounded-xl border border-[var(--color-border)] space-y-1">
                <span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider block">
                  {t('ordersUi.detail.address')}
                </span>
                <p className="text-[var(--color-text)] font-medium break-words">{order.shippingAddress.address}</p>
                <p className="text-xs text-[var(--color-text-muted)] break-words">
                  {order.shippingAddress.city}, {order.shippingAddress.department}
                </p>
                {order.shippingAddress.notes && (
                  <p className="text-xs text-[var(--color-text-muted)] break-words">{t('ordersUi.detail.addressNotes', { notes: order.shippingAddress.notes })}</p>
                )}
              </div>
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 pb-2">
              <Icon name="ShoppingBag" size={18} className="text-[var(--color-primary)]" />
              <span>{t('ordersUi.detail.itemsSection')}</span>
            </h2>

            <ul>
              {order.items.length === 0 ? (
                <li className="text-sm text-[var(--color-text-subtle)] italic py-2">{t('ordersUi.detail.noItems')}</li>
              ) : (
                order.items.map((item) => (
                  <li key={item.id} className="py-3 flex justify-between items-center gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--color-text)] break-words">{item.name}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {t('ordersUi.detail.quantityLine', { quantity: item.quantity, price: item.unitPrice.formatted })}
                      </p>
                    </div>
                    <MoneyText amount={item.subtotal.amount} size="sm" className="font-bold" />
                  </li>
                ))
              )}
            </ul>

            <dl className="bg-[var(--color-surface-subtle)] p-4 rounded-xl space-y-2 border border-[var(--color-border)] text-sm">
              <div className="flex justify-between gap-3 text-[var(--color-text-muted)]">
                <dt>{t('ordersUi.detail.subtotal')}</dt>
                <dd><MoneyText amount={order.subtotal.amount} size="sm" /></dd>
              </div>
              <div className="flex justify-between gap-3 text-[var(--color-text-muted)]">
                <dt>{t('ordersUi.detail.tax')}</dt>
                <dd><MoneyText amount={order.tax.amount} size="sm" /></dd>
              </div>
              <div className="flex justify-between gap-3 text-[var(--color-text-muted)]">
                <dt>{t('ordersUi.detail.shipping')}</dt>
                <dd><MoneyText amount={order.shipping.amount} size="sm" /></dd>
              </div>
              {(order.discountCop ?? 0) > 0 && (
                <div className="flex justify-between gap-3 text-[var(--color-text-muted)]">
                  <dt>
                    {order.couponCode
                      ? t('promotions.orderDiscount', { code: order.couponCode })
                      : t('promotions.orderDiscountNoCode')}
                  </dt>
                  <dd><MoneyText amount={-(order.discountCop ?? 0)} mode="exact" size="sm" /></dd>
                </div>
              )}
              <div className="flex justify-between gap-3 pt-2 text-base font-bold text-[var(--color-text)]">
                <dt>{t('ordersUi.detail.total')}</dt>
                <dd className="text-[var(--color-primary)]">
                  <MoneyText amount={order.total.amount} size="lg" className="font-bold" />
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="font-semibold text-base text-[var(--color-text)] pb-2">
              {t('ordersUi.detail.statusSection')}
            </h2>
            <OrderStatusAction order={order} onRefreshNeeded={() => void refetch()} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5 space-y-3">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 pb-2">
              <Icon name="CreditCard" size={18} className="text-[var(--color-primary)]" />
              <span>{t('ordersUi.detail.paymentSection')}</span>
            </h2>
            <div className="space-y-2 text-sm">
              <div>
                <span className="text-xs text-[var(--color-text-subtle)] block">{t('ordersUi.detail.paymentMethod')}</span>
                <span className="font-medium text-[var(--color-text)]">{t(PAYMENT_METHOD_LABEL[order.paymentMethod])}</span>
              </div>
              <div>
                <span className="text-xs text-[var(--color-text-subtle)] block">{t('ordersUi.detail.paymentState')}</span>
                <PaymentStatusBadge status={order.paymentStatus} />
              </div>
              {(order.refundedCop ?? 0) > 0 && (
                <div>
                  <span className="text-xs text-[var(--color-text-subtle)] block">{t('ordersUi.refund.refundedLabel')}</span>
                  <MoneyText amount={order.refundedCop ?? 0} mode="exact" size="sm" className="font-semibold" />
                </div>
              )}
            </div>
          </Card>

          <OrderRefundCard order={order} />

          <OrderShipmentCard order={order} />

          <OrderInvoiceCard order={order} />

          {(order.termsAcceptedAt || order.dataProcessingAcceptedAt || order.policiesVersion) && (
            <Card className="p-5 space-y-3">
              <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 pb-2">
                <Icon name="ShieldCheck" size={18} className="text-[var(--color-primary)]" />
                <span>{t('ordersUi.detail.policiesSection')}</span>
              </h2>
              <div className="space-y-2 text-sm">
                {order.policiesVersion && (
                  <div>
                    <span className="text-xs text-[var(--color-text-subtle)] block">
                      {t('ordersUi.detail.policiesVersion')}
                    </span>
                    <span className="font-medium text-[var(--color-text)]">
                      {t('ordersUi.detail.policiesVersionValue', { version: order.policiesVersion })}
                    </span>
                  </div>
                )}
                {order.termsAcceptedAt && (
                  <div>
                    <span className="text-xs text-[var(--color-text-subtle)] block">
                      {t('ordersUi.detail.policiesAcceptedAtLabel')}
                    </span>
                    <span className="font-medium text-[var(--color-text)]">
                      {t('ordersUi.detail.policiesAcceptedAt', { date: formatDate(order.termsAcceptedAt) })}
                    </span>
                  </div>
                )}
                {order.dataProcessingAcceptedAt && (
                  <div>
                    <span className="text-xs text-[var(--color-text-subtle)] block">
                      {t('ordersUi.detail.dataConsentAcceptedAtLabel')}
                    </span>
                    <span className="font-medium text-[var(--color-text)]">
                      {t('ordersUi.detail.policiesAcceptedAt', { date: formatDate(order.dataProcessingAcceptedAt) })}
                    </span>
                  </div>
                )}
              </div>
            </Card>
          )}

          <Card className="p-5">
            <OrderTimeline order={order} />
          </Card>
        </div>
      </div>
    </div>
  );
};
