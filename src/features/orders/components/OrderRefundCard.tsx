import React, { useState } from 'react';
import { Badge, Button, Card, Dialog, ErrorState, Icon, MoneyText, Skeleton, useToast } from '@/shared/ui';
import { formatCurrencyCOP, formatDateTime, useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import type { TranslationKey } from '@/shared/i18n/types';
import type { OrderViewModel } from '../api/mappers';
import { REFUNDABLE_PAYMENT_STATUSES, REFUND_HISTORY_PAYMENT_STATUSES, type OrderRefund, type OrderRefundStatus } from '../api/payments.constants';
import { useOrderRefunds, useResolveOrderRefund } from '../api/useOrderRefunds';
import { refundErrorKey } from './refundErrors';
import { RefundOrderDialog } from './RefundOrderDialog';

const STATUS_BADGE: Record<OrderRefundStatus, { label: TranslationKey; variant: 'warning' | 'success' | 'neutral' }> = {
  requested: { label: 'ordersUi.refund.status.requested', variant: 'warning' },
  confirmed: { label: 'ordersUi.refund.status.confirmed', variant: 'success' },
  rejected: { label: 'ordersUi.refund.status.rejected', variant: 'neutral' },
};

interface PendingResolution {
  refund: OrderRefund;
  outcome: 'confirmed' | 'rejected';
}

/**
 * Reembolsos del pedido: lo que queda por devolver, el historial y las acciones. Pedir un reembolso es de owner y admin; confirmar o
 * descartar uno en curso es solo del owner (separación de funciones). El servidor decide cada cosa: aquí solo se refleja.
 */
export const OrderRefundCard: React.FC<{ order: OrderViewModel }> = ({ order }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const { showSuccess, showError } = useToast();
  const canRefund = can(user?.role, 'payments:refund');
  const canResolve = can(user?.role, 'payments:resolve');
  // Solo los pedidos pagados en línea tienen un cobro que devolver desde SalePilot.
  const isOnline = order.paymentMethod === 'hosted_redirect' && REFUND_HISTORY_PAYMENT_STATUSES.includes(order.paymentStatus);
  const enabled = canRefund && isOnline;
  const { data, isLoading, isError, error, refetch } = useOrderRefunds(order.id, enabled);
  const resolveRefund = useResolveOrderRefund();
  const [isRefundOpen, setIsRefundOpen] = useState(false);
  const [pending, setPending] = useState<PendingResolution | null>(null);

  if (!enabled) return null;

  const canRequest = REFUNDABLE_PAYMENT_STATUSES.includes(order.paymentStatus) && (data?.refundableCop ?? 0) > 0;

  const confirmResolution = async () => {
    if (!pending) return;
    try {
      await resolveRefund.mutateAsync({ orderId: order.id, refundId: pending.refund.id, outcome: pending.outcome });
      showSuccess(t(pending.outcome === 'confirmed' ? 'ordersUi.refund.confirmed' : 'ordersUi.refund.discarded'));
      setPending(null);
    } catch (resolveError: unknown) {
      showError(withRequestId(t(refundErrorKey(resolveError)), resolveError, t('errors.requestId')));
      setPending(null);
    }
  };

  return (
    <Card className="space-y-4 p-5">
      <h2 className="flex items-center gap-2 pb-1 text-base font-semibold text-[var(--color-text)]">
        <Icon name="Undo2" size={18} className="text-[var(--color-primary)]" />
        <span>{t('ordersUi.refund.title')}</span>
      </h2>

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      ) : isError || !data ? (
        <ErrorState error={error} message={t('ordersUi.refund.loadError')} onRetry={() => void refetch()} />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="min-w-0 rounded-xl bg-[var(--color-surface-subtle)] p-3">
              <dt className="text-xs text-[var(--color-text-subtle)]">{t('ordersUi.refund.refundable')}</dt>
              <dd><MoneyText amount={data.refundableCop} mode="exact" size="md" className="font-bold" /></dd>
            </div>
            <div className="min-w-0 rounded-xl bg-[var(--color-surface-subtle)] p-3">
              <dt className="text-xs text-[var(--color-text-subtle)]">{t('ordersUi.refund.refundedLabel')}</dt>
              <dd><MoneyText amount={order.refundedCop ?? 0} mode="exact" size="md" className="font-bold" /></dd>
            </div>
          </dl>

          {canRequest ? (
            <Button variant="danger" onClick={() => setIsRefundOpen(true)} aria-label={t('ordersUi.refund.actionAria', { number: order.orderNumber })} className="w-full sm:w-auto">
              <Icon name="Undo2" size={16} />
              <span>{t('ordersUi.refund.action')}</span>
            </Button>
          ) : (
            <p className="text-xs text-[var(--color-text-muted)]">{t('ordersUi.refund.nothingLeft')}</p>
          )}

          {data.items.length === 0 ? (
            <p className="text-sm italic text-[var(--color-text-subtle)]">{t('ordersUi.refund.none')}</p>
          ) : (
            <ul className="divide-y divide-[var(--color-border)]">
              {data.items.map((refund) => (
                <li key={refund.id} className="space-y-2 py-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <MoneyText amount={refund.amountCop} mode="exact" size="md" className="font-bold" />
                    <div className="flex flex-wrap items-center gap-1.5">
                      {refund.isTotal && <Badge variant="info">{t('ordersUi.refund.total')}</Badge>}
                      <Badge variant={STATUS_BADGE[refund.status].variant}>{t(STATUS_BADGE[refund.status].label)}</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--color-text-muted)]">{formatDateTime(refund.requestedAt)}</p>
                  <p className="break-words text-xs text-[var(--color-text)]">
                    <span className="font-semibold">{t('ordersUi.refund.reasonLabel')}: </span>
                    {refund.reason}
                  </p>
                  {refund.status === 'requested' &&
                    (canResolve ? (
                      <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() => setPending({ refund, outcome: 'confirmed' })}
                          aria-label={t('ordersUi.refund.confirmAria', { amount: formatCurrencyCOP(refund.amountCop) })}
                        >
                          <Icon name="CircleCheck" size={14} />
                          <span>{t('ordersUi.refund.confirm')}</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setPending({ refund, outcome: 'rejected' })}
                          aria-label={t('ordersUi.refund.discardAria', { amount: formatCurrencyCOP(refund.amountCop) })}
                        >
                          <Icon name="CircleX" size={14} />
                          <span>{t('ordersUi.refund.discard')}</span>
                        </Button>
                      </div>
                    ) : (
                      <p className="text-xs italic text-[var(--color-text-muted)]">{t('ordersUi.refund.ownerOnly')}</p>
                    ))}
                </li>
              ))}
            </ul>
          )}

          <p className="text-xs text-[var(--color-text-muted)]">{t('ordersUi.refund.moneyNote')}</p>
        </>
      )}

      <RefundOrderDialog isOpen={isRefundOpen} onClose={() => setIsRefundOpen(false)} order={order} refundableCop={data?.refundableCop ?? 0} />

      <Dialog
        isOpen={pending !== null}
        onClose={() => setPending(null)}
        title={t(pending?.outcome === 'rejected' ? 'ordersUi.refund.discard' : 'ordersUi.refund.confirm')}
        maxWidth="sm"
        dismissible={false}
      >
        {pending && (
          <div className="space-y-4 text-sm text-[var(--color-text)]">
            <p>{t(pending.outcome === 'confirmed' ? 'ordersUi.refund.confirmBody' : 'ordersUi.refund.discardBody', { amount: formatCurrencyCOP(pending.refund.amountCop) })}</p>
            <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
              <Button variant="outline" onClick={() => setPending(null)} disabled={resolveRefund.isPending}>
                <Icon name="X" size={14} />
                <span>{t('ordersUi.refund.dialog.cancel')}</span>
              </Button>
              <Button variant={pending.outcome === 'rejected' ? 'danger' : 'primary'} isLoading={resolveRefund.isPending} onClick={() => void confirmResolution()}>
                <Icon name={pending.outcome === 'rejected' ? 'CircleX' : 'CircleCheck'} size={14} />
                <span>{t(pending.outcome === 'rejected' ? 'ordersUi.refund.discard' : 'ordersUi.refund.confirm')}</span>
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </Card>
  );
};
