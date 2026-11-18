import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button, EmptyState, ErrorState, Icon, LinkButton, ListToolbar, PageHeader, SegmentedControl, Skeleton } from '@/shared/ui';
import { RESPONSIVE_GRID, XL_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { useMediaQuery } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { usePaymentIncidentsList } from '../api/usePaymentIncidents';
import {
  DEFAULT_INCIDENT_FILTER,
  INCIDENT_FILTERS,
  INCIDENT_PARAMS,
  type IncidentFilter,
  type PaymentIncident,
} from '../api/payments.constants';
import { PaymentIncidentCard, PaymentIncidentTable, RefundIncidentDialog, ResolveIncidentDialog } from '../components';
import { ORDERS_PATH } from './orders.paths';

const filterFrom = (value: string | null): IncidentFilter => INCIDENT_FILTERS.find((candidate) => candidate === value) ?? DEFAULT_INCIDENT_FILTER;

/**
 * Incidentes de pago (patrón P1, listado de entidades): dinero que llegó y no encaja con un pedido. Solo owner y admin (el servidor
 * decide). El filtro de estado vive en la dirección (`?status=`) para compartirlo. Patrón de carga: primera carga con esqueleto de la
 * estructura final; «Cargar más» sin esqueleto; contador honesto.
 */
export const PaymentIncidents: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  // Seis columnas: la tabla solo cabe desde xl (a 1024 px el menú lateral ya ocupa 260 px y «Acciones» se cortaba).
  const isTableAvailable = useMediaQuery(XL_MEDIA_QUERY);
  const filter = filterFrom(searchParams.get(INCIDENT_PARAMS.status));
  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = usePaymentIncidentsList(
    filter === 'all' ? undefined : filter,
  );
  const incidents = data?.pages.flatMap((page) => page.items) ?? [];
  const [toRefund, setToRefund] = useState<PaymentIncident | null>(null);
  const [toResolve, setToResolve] = useState<PaymentIncident | null>(null);

  const setFilter = (next: IncidentFilter) => {
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        if (next === DEFAULT_INCIDENT_FILTER) params.delete(INCIDENT_PARAMS.status);
        else params.set(INCIDENT_PARAMS.status, next);
        return params;
      },
      { replace: true },
    );
  };

  return (
    <div className="space-y-6 pb-20">
      <PageHeader
        title={t('paymentIncidents.title')}
        description={t('paymentIncidents.description')}
        actions={
          <LinkButton to={ORDERS_PATH} variant="outline" className="w-full sm:w-auto">
            <Icon name="ShoppingBag" size={16} />
            <span>{t('paymentIncidents.viewOrders')}</span>
          </LinkButton>
        }
      />

      <SegmentedControl<IncidentFilter>
        label={t('paymentIncidents.filterLabel')}
        semantics="pressed"
        fill
        value={filter}
        onChange={setFilter}
        options={INCIDENT_FILTERS.map((value) => ({ value, label: t(`paymentIncidents.filter.${value}`) }))}
      />

      {/* Con error no hay cifra honesta que mostrar: un contador viejo junto al aviso de fallo confunde. */}
      {!isError && (
        <ListToolbar isLoading={isLoading} summary={t(incidents.length === 1 ? 'paymentIncidents.showing_one' : 'paymentIncidents.showing_other', { count: incidents.length })} />
      )}

      {isLoading ? (
        <div role="status" aria-busy="true">
          <span className="sr-only">{t('common.loading')}</span>
          {isTableAvailable ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            <div className={RESPONSIVE_GRID.entity}>
              {Array.from({ length: 4 }, (_, index) => (
                <Skeleton key={index} className="h-44 w-full rounded-2xl" />
              ))}
            </div>
          )}
        </div>
      ) : isError ? (
        // Sin `message`: el texto lo elige ErrorState según la causa (sin conexión, servidor, permiso, límite o red).
        <ErrorState error={error} title={t('paymentIncidents.loadError')} onRetry={() => void refetch()} />
      ) : incidents.length === 0 ? (
        filter === 'open' ? (
          <EmptyState headingLevel="h2" title={t('paymentIncidents.emptyOpenTitle')} description={t('paymentIncidents.emptyOpenDesc')} />
        ) : (
          <EmptyState
            headingLevel="h2"
            title={t('paymentIncidents.emptyFilteredTitle')}
            description={t('paymentIncidents.emptyFilteredDesc')}
            actionLabel={t('paymentIncidents.showAll')}
            actionIcon={<Icon name="List" size={14} />}
            onAction={() => setFilter('all')}
          />
        )
      ) : (
        <div className="space-y-4">
          {isTableAvailable ? (
            <PaymentIncidentTable incidents={incidents} onRefund={setToRefund} onResolve={setToResolve} />
          ) : (
            <div className={RESPONSIVE_GRID.entity}>
              {incidents.map((incident) => (
                <PaymentIncidentCard key={incident.id} incident={incident} onRefund={setToRefund} onResolve={setToResolve} />
              ))}
            </div>
          )}

          {hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button variant="outline" onClick={() => void fetchNextPage()} isLoading={isFetchingNextPage}>
                <Icon name="ChevronDown" size={16} />
                <span>{t('paymentIncidents.loadMore')}</span>
              </Button>
            </div>
          )}
        </div>
      )}

      <RefundIncidentDialog incident={toRefund} onClose={() => setToRefund(null)} />
      <ResolveIncidentDialog incident={toResolve} onClose={() => setToResolve(null)} />
    </div>
  );
};
