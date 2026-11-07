import React, { useState } from 'react';
import { Badge, Button, Card, ErrorState, FormField, Icon, LinkButton, Select, Skeleton, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { panelPath } from '@/shared/navigation';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import type { TranslationKey } from '@/shared/i18n/types';
import type { OrderViewModel, ShipmentViewModel } from '../api/mappers';
import { SHIPMENT_ELIGIBLE_STATUSES } from '../api/orders.constants';
import { useCreateShipment, useFulfillmentIntegrations } from '../api/useOrderMutations';
import { fulfillmentErrorKey, safeHttpsUrl } from './fulfillmentErrors';

const STATUS_BADGE: Record<ShipmentViewModel['status'], { label: TranslationKey; variant: 'info' | 'success' | 'warning' }> = {
  created: { label: 'ordersUi.shipment.status.created', variant: 'info' },
  in_transit: { label: 'ordersUi.shipment.status.in_transit', variant: 'info' },
  delivered: { label: 'ordersUi.shipment.status.delivered', variant: 'success' },
  incident: { label: 'ordersUi.shipment.status.incident', variant: 'warning' },
};

const CARRIER_LABEL: Record<ShipmentViewModel['carrier'], TranslationKey> = {
  servientrega: 'ordersUi.shipment.carriers.servientrega',
  coordinadora: 'ordersUi.shipment.carriers.coordinadora',
  interrapidisimo: 'ordersUi.shipment.carriers.interrapidisimo',
};

const INTEGRATIONS_TAB_URL = `${panelPath.channels()}?tab=integrations`;

/** Envío del pedido: la guía con la transportadora conectada, su seguimiento o el siguiente paso para tenerla. */
export const OrderShipmentCard: React.FC<{ order: OrderViewModel }> = ({ order }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const { showSuccess, showError } = useToast();
  const createShipment = useCreateShipment();
  const canAct = can(user?.role, 'orders:write');
  const canConnect = can(user?.role, 'channels:write');
  const isEligible = SHIPMENT_ELIGIBLE_STATUSES.includes(order.orderStatus);
  const needsIntegration = !order.shipment && canAct && isEligible;
  const integrations = useFulfillmentIntegrations(needsIntegration);
  const [chosenId, setChosenId] = useState('');

  const handleCreate = async (integrationId: string | undefined) => {
    try {
      await createShipment.mutateAsync({ id: order.id, ...(integrationId ? { integrationId } : {}) });
      showSuccess(t('ordersUi.shipment.created'));
    } catch (error: unknown) {
      showError(withRequestId(t(fulfillmentErrorKey('shipment', error)), error, t('errors.requestId')));
    }
  };

  const renderBody = () => {
    if (order.shipment) {
      const { carrier, trackingNumber, status, trackingUrl } = order.shipment;
      const url = safeHttpsUrl(trackingUrl);
      return (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--color-text)]">{t(CARRIER_LABEL[carrier])}</span>
            <Badge variant={STATUS_BADGE[status].variant}>{t(STATUS_BADGE[status].label)}</Badge>
          </div>
          <div>
            <span className="text-xs text-[var(--color-text-subtle)] block">{t('ordersUi.shipment.trackingNumber')}</span>
            <span className="font-mono font-medium text-[var(--color-text)] break-all">{trackingNumber}</span>
          </div>
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--color-primary)] underline underline-offset-2"
            >
              <Icon name="ExternalLink" size={14} />
              <span>{t('ordersUi.shipment.track')}</span>
            </a>
          )}
        </div>
      );
    }

    if (!canAct) return <p className="text-sm text-[var(--color-text-muted)]">{t('ordersUi.shipment.none')}</p>;
    if (!isEligible) return <p className="text-sm text-[var(--color-text-muted)]">{t('ordersUi.shipment.notYet')}</p>;

    if (integrations.isLoading) {
      return (
        <div role="status" aria-busy="true" className="space-y-2">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
      );
    }
    if (integrations.isError) {
      return <ErrorState error={integrations.error} message={t('ordersUi.shipment.loadError')} onRetry={() => void integrations.refetch()} />;
    }

    const connected = integrations.data?.shipping ?? [];
    if (connected.length === 0) {
      return (
        <div className="space-y-3">
          <p className="text-sm text-[var(--color-text-muted)]">{t('ordersUi.shipment.noCarrier')}</p>
          {canConnect ? (
            <LinkButton to={INTEGRATIONS_TAB_URL} variant="outline" size="sm">
              <Icon name="Plug" size={14} />
              <span>{t('ordersUi.fulfillment.connectCarrier')}</span>
            </LinkButton>
          ) : (
            <p className="text-xs text-[var(--color-text-muted)]">{t('ordersUi.fulfillment.askAdmin')}</p>
          )}
        </div>
      );
    }

    const needsChoice = connected.length > 1;
    const selectedId = needsChoice ? chosenId : connected[0]?.id;
    return (
      <div className="space-y-3">
        <p className="text-sm text-[var(--color-text-muted)]">{t('ordersUi.shipment.ready', { city: order.shippingAddress.city })}</p>
        {needsChoice && (
          <FormField label={t('ordersUi.shipment.chooseCarrier')}>
            <Select value={chosenId} onChange={(event) => setChosenId(event.target.value)}>
              <option value="">{t('ordersUi.shipment.chooseCarrierPlaceholder')}</option>
              {connected.map((integration) => (
                <option key={integration.id} value={integration.id}>
                  {integration.name}
                </option>
              ))}
            </Select>
          </FormField>
        )}
        <Button
          type="button"
          variant="primary"
          className="w-full sm:w-auto"
          isLoading={createShipment.isPending}
          disabled={!selectedId}
          onClick={() => void handleCreate(selectedId)}
        >
          <Icon name="Truck" size={16} />
          <span>{t('ordersUi.shipment.create')}</span>
        </Button>
      </div>
    );
  };

  return (
    <Card className="p-5 space-y-3">
      <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
        <Icon name="Truck" size={18} className="text-[var(--color-primary)]" />
        <span>{t('ordersUi.shipment.title')}</span>
      </h2>
      {renderBody()}
    </Card>
  );
};
