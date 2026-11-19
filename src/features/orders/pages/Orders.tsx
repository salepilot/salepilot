import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Skeleton, EmptyState, ErrorState, Icon, LinkButton, ListToolbar, ViewModeToggle, PageHeader } from '@/shared/ui';
import { useSession } from '@/shared/session';
import { can } from '@/shared/permissions';
import { DESKTOP_NAV_MEDIA_QUERY, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useGridDensity, useListViewMode, useMediaQuery } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { orderKeys } from '../api/queryKeys';
import { useOrdersList } from '../api/useOrders';
import { useQueryClient } from '@tanstack/react-query';
import { ExportButton, ImportButton, compactFilters } from '@/shared/dataTransfer';
import { OrderFilters, OrderTable, OrderCard } from '../components';
import type { OrderViewModel } from '../api/mappers';
import type { OrderListFilters } from '../api/queryKeys';
import { ORDER_PARAMS, ORDER_STATUSES, PAYMENT_STATUSES, type OrderView } from '../api/orders.constants';
import { orderDetailPath, PAYMENT_INCIDENTS_PATH } from './orders.paths';

const firstMatch = <T extends string>(values: readonly T[], candidate: string | null): T | undefined =>
  values.find((value) => value === candidate);

export const Orders: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useSession();
  const canSeeIncidents = can(user?.role, 'payments:refund');
  const [searchParams, setSearchParams] = useSearchParams();
  const isTableAvailable = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);
  const density = useGridDensity('orders');
  /** La vista (tabla o tarjetas): la dirección manda (enlace compartido) y la última elegida se recuerda. */
  const [viewMode, rememberViewMode] = useListViewMode('orders', searchParams.get(ORDER_PARAMS.view));
  const setViewMode = (mode: OrderView) => {
    rememberViewMode(mode);
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (mode === 'table') next.delete(ORDER_PARAMS.view);
        else next.set(ORDER_PARAMS.view, mode);
        next.delete(ORDER_PARAMS.cursor);
        return next;
      },
      { replace: true },
    );
  };

  const filters: OrderListFilters = {
    orderStatus: firstMatch(ORDER_STATUSES, searchParams.get(ORDER_PARAMS.status)),
    paymentStatus: firstMatch(PAYMENT_STATUSES, searchParams.get(ORDER_PARAMS.paymentStatus)),
    contactId: searchParams.get(ORDER_PARAMS.contactId) || undefined,
    q: searchParams.get(ORDER_PARAMS.query) || undefined,
  };

  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useOrdersList(filters);
  const allOrders = data?.pages.flatMap((page) => page.items) ?? [];
  const hasFilters = Boolean(filters.orderStatus || filters.paymentStatus || filters.contactId || filters.q);
  const exportFilters = compactFilters({ orderStatus: filters.orderStatus, paymentStatus: filters.paymentStatus, contactId: filters.contactId, q: filters.q });

  /** Limpia filtros y reinicia la paginación sin apilar historial. */
  const clearFilters = () => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(ORDER_PARAMS.status);
        next.delete(ORDER_PARAMS.paymentStatus);
        next.delete(ORDER_PARAMS.contactId);
        next.delete(ORDER_PARAMS.query);
        next.delete(ORDER_PARAMS.cursor);
        return next;
      },
      { replace: true },
    );
  };

  const contactName = allOrders[0]?.customerName;
  const clearContactFilter = () => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(ORDER_PARAMS.contactId);
        next.delete(ORDER_PARAMS.cursor);
        return next;
      },
      { replace: true },
    );
  };

  const openOrder = (order: OrderViewModel) => navigate(orderDetailPath(order.id));

  return (
    <div className="space-y-6 pb-20">
      <PageHeader
        title={t('orders.managementTitle')}
        description={t('orders.managementSubtitle')}
        actions={
          <>
            {canSeeIncidents && (
              <LinkButton to={PAYMENT_INCIDENTS_PATH} variant="outline" className="w-full sm:w-auto">
                <Icon name="ShieldAlert" size={16} />
                <span>{t('ordersUi.refund.openIncidents')}</span>
              </LinkButton>
            )}
            <ImportButton entity="orders" onCompleted={() => void queryClient.invalidateQueries({ queryKey: orderKeys.all })} className="w-full sm:w-auto" />
            <ExportButton entity="orders" filters={exportFilters} className="w-full sm:w-auto" />
          </>
        }
      />

      {filters.contactId && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3">
          <p className="flex items-center gap-2 text-sm font-medium text-[var(--color-text)]">
            <Icon name="UserRound" size={16} className="text-[var(--color-primary)]" />
            <span>{contactName ? t('ordersUi.filters.ofContact', { name: contactName }) : t('ordersUi.filters.ofContactGeneric')}</span>
          </p>
          <Button variant="outline" size="sm" onClick={clearContactFilter}>
            <Icon name="X" size={14} />
            <span>{t('ordersUi.filters.clearContact')}</span>
          </Button>
        </div>
      )}

      <OrderFilters />

      <ListToolbar isLoading={isLoading} summary={t(allOrders.length === 1 ? 'orders.showing_one' : 'orders.showing_other', { count: allOrders.length })}>
        <ViewModeToggle
          mode={viewMode}
          onModeChange={setViewMode}
          tableAvailable={isTableAvailable}
          density={density}
        />
      </ListToolbar>

      {isLoading ? (
        <div key="orders-loading" role="status" aria-busy="true">
          <span className="sr-only">{t('common.loading')}</span>
          {isTableAvailable && viewMode === 'table' ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-14 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            <div className={density.gridClass(RESPONSIVE_GRID.entity)}>
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-40 w-full rounded-2xl" />
              ))}
            </div>
          )}
        </div>
      ) : isError ? (
        <ErrorState error={error} title={t('orders.loadError')} message={t('orders.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : allOrders.length === 0 ? (
        hasFilters ? (
          <EmptyState
            headingLevel="h2"
            title={t('orders.emptyTitle')}
            description={t('orders.emptyDesc')}
            actionLabel={t('ordersUi.filters.clear')}
            actionIcon={<Icon name="FunnelX" size={14} />}
            onAction={clearFilters}
          />
        ) : (
          <EmptyState
            headingLevel="h2"
            title={t('ordersUi.empty.noOrdersTitle')}
            description={t('ordersUi.empty.noOrdersDesc')}
            actionLabel={t('ordersUi.empty.viewCatalog')}
            actionIcon={<Icon name="Package" size={14} />}
            onAction={() => navigate(panelPath.catalog())}
          />
        )
      ) : (
        <div key="orders-list" className="space-y-4">
          {isTableAvailable && viewMode === 'table' ? (
            <OrderTable orders={allOrders} onSelectOrder={openOrder} />
          ) : (
            <div className={density.gridClass(RESPONSIVE_GRID.entity)}>
              {allOrders.map((order) => (
                <OrderCard key={order.id} order={order} onSelect={openOrder} />
              ))}
            </div>
          )}

          {hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button variant="outline" onClick={() => void fetchNextPage()} isLoading={isFetchingNextPage}>
                <Icon name="ChevronDown" size={16} />
                <span>{t('orders.loadMore')}</span>
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

