import React from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Skeleton, EmptyState, ErrorState, Icon, IconButton } from '@/shared/ui';
import { DESKTOP_NAV_MEDIA_QUERY, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useMediaQuery } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { orderKeys } from '../api/queryKeys';
import { useOrdersList } from '../api/useOrders';
import { useQueryClient } from '@tanstack/react-query';
import { ExportButton, ImportButton, compactFilters } from '@/shared/dataTransfer';
import { OrderFilters, OrderTable, OrderCard } from '../components';
import type { OrderViewModel } from '../api/mappers';
import type { OrderListFilters } from '../api/queryKeys';
import { ORDER_PARAMS, ORDER_STATUSES, PAYMENT_STATUSES, parseOrderView, type OrderView } from '../api/orders.constants';
import { orderDetailPath } from './orders.paths';

const firstMatch = <T extends string>(values: readonly T[], candidate: string | null): T | undefined =>
  values.find((value) => value === candidate);

export const Orders: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const isTableAvailable = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);
  /** La vista (tabla o tarjetas) vive en la dirección: compartible y sin almacenamiento. */
  const viewMode = parseOrderView(searchParams.get(ORDER_PARAMS.view));
  const setViewMode = (mode: OrderView) => {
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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text)] flex items-center gap-2 outline-none">
            <Icon name="ShoppingBag" className="text-[var(--color-primary)]" size={24} />
            <span>{t('orders.managementTitle')}</span>
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('orders.managementSubtitle')}</p>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <ImportButton entity="orders" onCompleted={() => void queryClient.invalidateQueries({ queryKey: orderKeys.all })} className="w-full sm:w-auto" />
          <ExportButton entity="orders" filters={exportFilters} className="w-full sm:w-auto" />
        </div>
      </div>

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

      <div className="flex justify-between items-center bg-[var(--color-surface)] p-3 rounded-2xl border border-[var(--color-border)]">
        <span className="text-xs text-[var(--color-text-muted)] font-medium px-2" aria-live="polite">
          {t(allOrders.length === 1 ? 'orders.showing_one' : 'orders.showing_other', { count: allOrders.length })}
        </span>

        {isTableAvailable && (
          <div role="group" aria-label={t('catalog.viewMode')} className="flex items-center gap-1">
          <IconButton
            variant={viewMode === 'table' ? 'secondary' : 'ghost'}
            aria-pressed={viewMode === 'table'}
            aria-label={t('orders.viewTable')}
            title={t('orders.viewTable')}
            onClick={() => setViewMode('table')}
          >
            <Icon name="List" size={16} />
          </IconButton>
          <IconButton
            variant={viewMode === 'cards' ? 'secondary' : 'ghost'}
            aria-pressed={viewMode === 'cards'}
            aria-label={t('orders.viewCards')}
            title={t('orders.viewCards')}
            onClick={() => setViewMode('cards')}
          >
            <Icon name="LayoutGrid" size={16} />
          </IconButton>
          </div>
        )}
      </div>

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('common.loading')}</span>
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-14 w-full rounded-xl" />
          ))}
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
        <div className="space-y-4">
          {isTableAvailable && viewMode === 'table' ? (
            <OrderTable orders={allOrders} onSelectOrder={openOrder} />
          ) : (
            <div className={RESPONSIVE_GRID.entity}>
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

