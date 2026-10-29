import React from 'react';
import { panelPath } from '@/shared/navigation';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageSquare, MapPin, CreditCard, ShoppingBag } from 'lucide-react';
import { Card, Button, ErrorState, Skeleton } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { useTranslation } from '@/shared/i18n';
import { formatDate } from '@/shared/i18n/formatters';
import { useOrder } from '../api/useOrders';
import { OrderStatusBadge, PaymentStatusBadge, OrderStatusAction, OrderTimeline } from '../components';
import { PAYMENT_METHOD_LABEL } from '../api/orderLabels.constants';
import { ORDERS_PATH } from './orders.paths';

export const OrderDetail: React.FC = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: order, isLoading, error, refetch } = useOrder(id);

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="space-y-6 max-w-4xl mx-auto">
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-8 w-48 rounded-xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-4xl mx-auto space-y-4">
        <h1 className="text-xl font-bold text-[var(--color-text)]">{t('ordersUi.detail.notFoundTitle')}</h1>
        <ErrorState
          title={t('ordersUi.detail.notFoundTitle')}
          message={t('ordersUi.detail.notFoundDesc')}
          error={error}
          {...(error ? { onRetry: () => void refetch() } : {})}
        />
        <Button variant="outline" onClick={() => navigate(ORDERS_PATH)}>
          {t('ordersUi.detail.backToOrders')}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => navigate(ORDERS_PATH)} className="p-2 rounded-xl" aria-label={t('ordersUi.detail.backAria')}>
            <ArrowLeft aria-hidden="true" size={18} />
          </Button>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold text-[var(--color-text)]">{t('ordersUi.detail.title', { number: order.orderNumber })}</h1>
              <OrderStatusBadge status={order.orderStatus} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">{t('ordersUi.detail.registered', { date: formatDate(order.createdAt) })}</p>
          </div>
        </div>

        <Link
          to={panelPath.conversations(order.orderNumber)}
          className="inline-flex min-h-[44px] items-center gap-2 px-3 text-sm font-medium text-[var(--color-primary)] bg-[var(--color-primary-light)] rounded-xl"
        >
          <MessageSquare aria-hidden="true" size={16} />
          <span>{t('ordersUi.detail.viewConversation')}</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <MapPin aria-hidden="true" size={18} className="text-[var(--color-primary)]" />
              <span>{t('ordersUi.detail.customerSection')}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-xs text-[var(--color-text-subtle)] block font-medium">{t('ordersUi.detail.customer')}</span>
                <span className="font-semibold text-[var(--color-text)]">{order.customerName}</span>
              </div>
              {order.customerPhone && (
                <div>
                  <span className="text-xs text-[var(--color-text-subtle)] block font-medium">{t('ordersUi.detail.phone')}</span>
                  <MaskedValue value={order.customerPhone} type="phone" />
                </div>
              )}
              <div className="sm:col-span-2 bg-[var(--color-surface-subtle)] p-3 rounded-xl border border-[var(--color-border)] space-y-1">
                <span className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wider block">
                  {t('ordersUi.detail.address')}
                </span>
                <p className="text-[var(--color-text)] font-medium">{order.shippingAddress.address}</p>
                <p className="text-xs text-[var(--color-text-muted)]">
                  {order.shippingAddress.city}, {order.shippingAddress.department}
                </p>
                {order.shippingAddress.notes && (
                  <p className="text-xs text-[var(--color-text-muted)]">{t('ordersUi.detail.addressNotes', { notes: order.shippingAddress.notes })}</p>
                )}
              </div>
            </div>
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <ShoppingBag aria-hidden="true" size={18} className="text-[var(--color-primary)]" />
              <span>{t('ordersUi.detail.itemsSection')}</span>
            </h2>

            <ul className="divide-y divide-[var(--color-border)]">
              {order.items.length === 0 ? (
                <li className="text-sm text-[var(--color-text-subtle)] italic py-2">{t('ordersUi.detail.noItems')}</li>
              ) : (
                order.items.map((item) => (
                  <li key={item.id} className="py-3 flex justify-between items-center gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-semibold text-[var(--color-text)]">{item.name}</p>
                      <p className="text-xs text-[var(--color-text-muted)]">
                        {t('ordersUi.detail.quantityLine', { quantity: item.quantity, price: item.unitPrice.formatted })}
                      </p>
                    </div>
                    <span className="font-bold text-[var(--color-text)] shrink-0">{item.subtotal.formatted}</span>
                  </li>
                ))
              )}
            </ul>

            <dl className="bg-[var(--color-surface-subtle)] p-4 rounded-xl space-y-2 border border-[var(--color-border)] text-sm">
              <div className="flex justify-between text-[var(--color-text-muted)]">
                <dt>{t('ordersUi.detail.subtotal')}</dt>
                <dd>{order.subtotal.formatted}</dd>
              </div>
              <div className="flex justify-between text-[var(--color-text-muted)]">
                <dt>{t('ordersUi.detail.tax')}</dt>
                <dd>{order.tax.formatted}</dd>
              </div>
              <div className="flex justify-between text-[var(--color-text-muted)]">
                <dt>{t('ordersUi.detail.shipping')}</dt>
                <dd>{order.shipping.formatted}</dd>
              </div>
              <div className="flex justify-between text-base font-bold text-[var(--color-text)] pt-2 border-t border-[var(--color-border)]">
                <dt>{t('ordersUi.detail.total')}</dt>
                <dd className="text-[var(--color-primary)] text-lg">{order.total.formatted}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 space-y-3">
            <h2 className="font-semibold text-base text-[var(--color-text)] border-b border-[var(--color-border)] pb-2">
              {t('ordersUi.detail.statusSection')}
            </h2>
            <OrderStatusAction order={order} onRefreshNeeded={() => void refetch()} />
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5 space-y-3">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <CreditCard aria-hidden="true" size={18} className="text-[var(--color-primary)]" />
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
            </div>
          </Card>

          <Card className="p-5">
            <OrderTimeline order={order} />
          </Card>
        </div>
      </div>
    </div>
  );
};
