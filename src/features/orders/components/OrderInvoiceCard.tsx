import React, { useState } from 'react';
import { Badge, Button, Card, ErrorState, FormField, Icon, LinkButton, Select, Skeleton, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { withRequestId } from '@/shared/api/errors';
import { panelPath } from '@/shared/navigation';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import type { TranslationKey } from '@/shared/i18n/types';
import type { InvoiceViewModel, OrderViewModel } from '../api/mappers';
import { INVOICE_ELIGIBLE_PAYMENT } from '../api/orders.constants';
import { useCreateInvoice, useFulfillmentIntegrations } from '../api/useOrderMutations';
import { fulfillmentErrorKey, safeHttpsUrl } from './fulfillmentErrors';

const STATUS_BADGE: Record<InvoiceViewModel['status'], { label: TranslationKey; variant: 'info' | 'success' | 'danger' }> = {
  pending: { label: 'ordersUi.invoice.status.pending', variant: 'info' },
  issued: { label: 'ordersUi.invoice.status.issued', variant: 'success' },
  rejected: { label: 'ordersUi.invoice.status.rejected', variant: 'danger' },
};

const PROVIDER_LABEL: Record<InvoiceViewModel['provider'], TranslationKey> = {
  siigo: 'ordersUi.invoice.providers.siigo',
  alegra: 'ordersUi.invoice.providers.alegra',
};

const INTEGRATIONS_TAB_URL = `${panelPath.channels()}?tab=integrations`;

/**
 * Factura electrónica del pedido. SalePilot la pide al proveedor conectado; la validez fiscal la da el
 * proveedor ante la autoridad tributaria, y así se dice en pantalla.
 */
export const OrderInvoiceCard: React.FC<{ order: OrderViewModel }> = ({ order }) => {
  const { t } = useTranslation();
  const { user } = useSession();
  const { showSuccess, showError } = useToast();
  const createInvoice = useCreateInvoice();
  const canAct = can(user?.role, 'orders:invoice');
  const canConnect = can(user?.role, 'channels:write');
  const isEligible = order.paymentStatus === INVOICE_ELIGIBLE_PAYMENT;
  // Una factura rechazada no es una factura emitida: se corrige el dato y se vuelve a enviar.
  const isRejected = order.invoice?.status === 'rejected';
  const needsIntegration = (!order.invoice || isRejected) && canAct && isEligible;
  const integrations = useFulfillmentIntegrations(needsIntegration);
  const [chosenId, setChosenId] = useState('');

  const handleCreate = async (integrationId: string | undefined) => {
    try {
      await createInvoice.mutateAsync({ id: order.id, ...(integrationId ? { integrationId } : {}) });
      showSuccess(t('ordersUi.invoice.created'));
    } catch (error: unknown) {
      showError(withRequestId(t(fulfillmentErrorKey('invoice', error)), error, t('errors.requestId')));
    }
  };

  const renderSummary = (invoice: NonNullable<OrderViewModel['invoice']>) => {
      const { provider, number, status, documentUrl } = invoice;
      const url = safeHttpsUrl(documentUrl);
      return (
        <div className="space-y-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[var(--color-text)]">{t(PROVIDER_LABEL[provider])}</span>
            <Badge variant={STATUS_BADGE[status].variant}>{t(STATUS_BADGE[status].label)}</Badge>
          </div>
          {number && (
            <div>
              <span className="text-xs text-[var(--color-text-subtle)] block">{t('ordersUi.invoice.number')}</span>
              <span className="font-mono font-medium text-[var(--color-text)] break-all">{number}</span>
            </div>
          )}
          {status === 'rejected' && (
            <p role="alert" className="rounded-xl bg-[var(--color-danger-bg)] p-3 text-xs text-[var(--color-danger-text)]">
              {t('ordersUi.invoice.rejectedNote')}
            </p>
          )}
          {url && (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--color-primary)] underline underline-offset-2"
            >
              <Icon name="Download" size={14} />
              <span>{t('ordersUi.invoice.download')}</span>
            </a>
          )}
          <p className="text-xs text-[var(--color-text-muted)]">{t('ordersUi.invoice.legalNote')}</p>
        </div>
      );
  };

  /** Emitir la factura (o reenviar la rechazada): elegir proveedor si hay varios y un solo botón primario. */
  const renderIssue = () => {
    if (!canAct) return <p className="text-sm text-[var(--color-text-muted)]">{t('ordersUi.invoice.none')}</p>;
    if (!isEligible) return <p className="text-sm text-[var(--color-text-muted)]">{t('ordersUi.invoice.notYet')}</p>;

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
      return <ErrorState error={integrations.error} message={t('ordersUi.invoice.loadError')} onRetry={() => void integrations.refetch()} />;
    }

    const connected = integrations.data?.invoicing ?? [];
    if (connected.length === 0) {
      return (
        <div className="space-y-3">
          <p className="text-sm text-[var(--color-text-muted)]">{t('ordersUi.invoice.noProvider')}</p>
          {canConnect ? (
            <LinkButton to={INTEGRATIONS_TAB_URL} variant="outline" size="sm">
              <Icon name="Plug" size={14} />
              <span>{t('ordersUi.fulfillment.connectInvoicing')}</span>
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
        <p className="text-sm text-[var(--color-text-muted)]">{t(isRejected ? 'ordersUi.invoice.retryReady' : 'ordersUi.invoice.ready')}</p>
        {needsChoice && (
          <FormField label={t('ordersUi.invoice.chooseProvider')}>
            <Select value={chosenId} onChange={(event) => setChosenId(event.target.value)}>
              <option value="">{t('ordersUi.invoice.chooseProviderPlaceholder')}</option>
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
          isLoading={createInvoice.isPending}
          disabled={!selectedId}
          onClick={() => void handleCreate(selectedId)}
        >
          <Icon name="FileText" size={16} />
          <span>{t(isRejected ? 'ordersUi.invoice.retry' : 'ordersUi.invoice.create')}</span>
        </Button>
        {!isRejected && <p className="text-xs text-[var(--color-text-muted)]">{t('ordersUi.invoice.legalNote')}</p>}
      </div>
    );
  };

  const renderBody = () => {
    // Emitida o pendiente, o rechazada para quien no puede reenviarla: solo el resumen.
    if (order.invoice && (!isRejected || !canAct)) return renderSummary(order.invoice);
    if (order.invoice) {
      return (
        <div className="space-y-4">
          {renderSummary(order.invoice)}
          {renderIssue()}
        </div>
      );
    }
    return renderIssue();
  };

  return (
    <Card className="p-5 space-y-3">
      <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
        <Icon name="FileText" size={18} className="text-[var(--color-primary)]" />
        <span>{t('ordersUi.invoice.title')}</span>
      </h2>
      {renderBody()}
    </Card>
  );
};
