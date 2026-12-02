import React, { useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { formatDate } from '@/shared/i18n/formatters';
import { panelPath } from '@/shared/navigation';
import { useSellsServices } from '@/shared/commerce';
import { Badge, Button, EmptyState, ErrorState, Icon, LinkButton, MoneyText, Sheet, Skeleton } from '@/shared/ui';
import {
  CONTACT_ORDER_PAYMENT_LABEL,
  CONTACT_ORDER_STATUS_LABEL,
  CONTACT_ORDER_STATUS_VARIANT,
  isChargeableOrder,
  type ContactOrder,
} from '../api/contactOrders.constants';
import type { useContactOrders } from '../api/useContactOrders';
import { ChargeOrderDialog } from './ChargeOrderDialog';

const SKELETON_ROWS = 3;

interface ContactOrdersPanelProps {
  isOpen: boolean;
  onClose: () => void;
  contactId: string;
  contactName: string;
  /** Conversación desde la que se cobra: al confirmarse el pago llega el aviso `payment_changed`. */
  conversationId: string;
  /** Permite cobrar con enlace de pago (entitlement `payments.in_chat` + rol con `orders:write`). */
  canCharge: boolean;
  query: ReturnType<typeof useContactOrders>;
}

/** Pedidos recientes del cliente del chat, sin salir de la conversación. */
export const ContactOrdersPanel: React.FC<ContactOrdersPanelProps> = ({ isOpen, onClose, contactId, contactName, conversationId, canCharge, query }) => {
  const { t } = useTranslation();
  const sellsServices = useSellsServices();
  const [chargeOrder, setChargeOrder] = useState<ContactOrder | null>(null);
  const orders = query.data?.items ?? [];

  const body = () => {
    if (query.isLoading) {
      return (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      );
    }
    if (query.isError) {
      return (
        <ErrorState
          error={query.error}
          title={t('conversations.orders.loadError')}
          message={t('conversations.orders.loadErrorDesc')}
          onRetry={() => void query.refetch()}
        />
      );
    }
    if (orders.length === 0) {
      return (
        <EmptyState
          headingLevel="h3"
          title={t('conversations.orders.emptyTitle')}
          description={t('conversations.orders.emptyDesc')}
        />
      );
    }
    return (
      <ul className="space-y-3">
        {orders.map((order) => (
          <li key={order.id} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[var(--color-text)]">{order.orderNumber}</span>
              <MoneyText amount={order.totalCop} size="sm" className="font-bold" />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant={CONTACT_ORDER_STATUS_VARIANT[order.orderStatus]}>{t(CONTACT_ORDER_STATUS_LABEL[order.orderStatus])}</Badge>
              <Badge variant="neutral">{t(CONTACT_ORDER_PAYMENT_LABEL[order.paymentStatus])}</Badge>
              <span className="text-xs text-[var(--color-text-muted)]">{formatDate(new Date(order.createdAt))}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <LinkButton
                to={panelPath.order(order.id)}
                variant="outline"
                size="sm"
                aria-label={t('conversations.orders.openOrder', { number: order.orderNumber })}
              >
                <Icon name="ExternalLink" size={14} />
                <span>{t('conversations.orders.open')}</span>
              </LinkButton>
              {canCharge && isChargeableOrder(order) && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setChargeOrder(order)}
                  aria-label={t('conversations.charge.openAria', { number: order.orderNumber })}
                  className="flex items-center gap-1.5"
                >
                  <Icon name="HandCoins" size={14} />
                  <span>{t('conversations.charge.label')}</span>
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <>
      <Sheet isOpen={isOpen} onClose={onClose} position="right" title={t('conversations.orders.title')}>
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-text-muted)]">{t('conversations.orders.subtitle', { name: contactName })}</p>
          {body()}
          {query.data?.hasMore && (
            <p className="text-xs text-[var(--color-text-muted)]">{t('conversations.orders.hasMore')}</p>
          )}
          {query.isSuccess && orders.length > 0 && (
            <LinkButton to={panelPath.ordersOfContact(contactId)} variant="secondary" size="md" fullWidth>
              <Icon name="ShoppingBag" size={16} />
              <span>{t('conversations.orders.viewAll')}</span>
            </LinkButton>
          )}
          {sellsServices && (
            <LinkButton to={panelPath.bookingsOfContact(contactId)} variant="outline" size="md" fullWidth>
              <Icon name="CalendarDays" size={16} />
              <span>{t('conversations.orders.viewBookings', { name: contactName })}</span>
            </LinkButton>
          )}
        </div>
      </Sheet>

      {chargeOrder && (
        <ChargeOrderDialog
          isOpen
          onClose={() => setChargeOrder(null)}
          order={chargeOrder}
          contactId={contactId}
          conversationId={conversationId}
        />
      )}
    </>
  );
};
