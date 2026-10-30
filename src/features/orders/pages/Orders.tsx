/* eslint-disable i18next/no-literal-string */
import React, { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Card, Button, Skeleton, EmptyState, ErrorState, Icon, IconButton } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useTranslation } from '@/shared/i18n';
import { orderKeys } from '../api/queryKeys';
import { useOrdersList } from '../api/useOrders';
import { useQueryClient } from '@tanstack/react-query';
import { ExportButton, ImportButton, compactFilters } from '@/shared/dataTransfer';
import { OrderFilters, OrderTable, OrderCard } from '../components';
import type { OrderViewModel } from '../api/mappers';
import type { OrderListFilters } from '../api/queryKeys';
import { ORDER_PARAMS, ORDER_STATUSES, PAYMENT_STATUSES } from '../api/orders.constants';
import { orderDetailPath } from './orders.paths';
import { usePersistentSelection } from '@/shared/hooks';

const firstMatch = <T extends string>(values: readonly T[], candidate: string | null): T | undefined =>
  values.find((value) => value === candidate);

export const Orders: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [viewMode, setViewMode] = usePersistentSelection(
    'salepilot.ui.orders.view',
    ['cards', 'table'],
    'table',
  );
  const h1Ref = useRef<HTMLHeadingElement>(null);

  const filters: OrderListFilters = {
    orderStatus: firstMatch(ORDER_STATUSES, searchParams.get(ORDER_PARAMS.status)),
    paymentStatus: firstMatch(PAYMENT_STATUSES, searchParams.get(ORDER_PARAMS.paymentStatus)),
    q: searchParams.get(ORDER_PARAMS.query) || undefined,
  };

  const { data, isLoading, isError, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useOrdersList(filters);
  const allOrders = data?.pages.flatMap((page) => page.items) ?? [];
  const hasFilters = Boolean(filters.orderStatus || filters.paymentStatus || filters.q);
  const exportFilters = compactFilters({ orderStatus: filters.orderStatus, paymentStatus: filters.paymentStatus, q: filters.q });

  useEffect(() => {
    h1Ref.current?.focus({ preventScroll: true });
  }, []);

  const openOrder = (order: OrderViewModel) => navigate(orderDetailPath(order.id));

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 ref={h1Ref} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] flex items-center gap-2 outline-none">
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

      <OrderFilters />

      <div className="flex justify-between items-center bg-[var(--color-surface)] p-3 rounded-2xl border border-[var(--color-border)]">
        <span className="text-xs text-[var(--color-text-muted)] font-medium px-2" aria-live="polite">
          {allOrders.length} {t(allOrders.length === 1 ? 'orders.found_one' : 'orders.found_other')}
        </span>

        <div role="group" aria-label={t('catalog.viewMode')} className="hidden items-center gap-1 md:flex">
          <IconButton
            variant={viewMode === 'table' ? 'secondary' : 'ghost'}
            aria-pressed={viewMode === 'table'}
            aria-label={t('contacts.viewTable')}
            title={t('contacts.viewTable')}
            onClick={() => setViewMode('table')}
          >
            <Icon name="List" size={16} />
          </IconButton>
          <IconButton
            variant={viewMode === 'cards' ? 'secondary' : 'ghost'}
            aria-pressed={viewMode === 'cards'}
            aria-label={t('contacts.viewCards')}
            title={t('contacts.viewCards')}
            onClick={() => setViewMode('cards')}
          >
            <Icon name="LayoutGrid" size={16} />
          </IconButton>
        </div>
      </div>

      {isLoading ? (
        <div role="status" aria-busy="true" className="space-y-4">
          <span className="sr-only">{t('common.loading')}</span>
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState error={error} title={t('orders.loadError')} message={t('orders.loadErrorDesc')} onRetry={() => void refetch()} />
      ) : allOrders.length === 0 ? (
        <EmptyState
          title={hasFilters ? t('orders.emptyTitle') : t('ordersUi.empty.noOrdersTitle')}
          description={hasFilters ? t('orders.emptyDesc') : t('ordersUi.empty.noOrdersDesc')}
        />
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 md:hidden">
            {allOrders.map((order) => (
              <OrderCard key={order.id} order={order} onSelect={openOrder} />
            ))}
          </div>

          <div className="hidden md:block">
            {viewMode === 'table' ? (
              <Card className="p-0 overflow-x-auto">
                <OrderTable orders={allOrders} onSelectOrder={openOrder} />
              </Card>
            ) : (
              <div className={RESPONSIVE_GRID.entity}>
                {allOrders.map((order) => (
                  <OrderCard key={order.id} order={order} onSelect={openOrder} />
                ))}
              </div>
            )}
          </div>

          {hasNextPage && (
            <div className="flex justify-center pt-2">
              <Button variant="outline" onClick={() => void fetchNextPage()} isLoading={isFetchingNextPage}>
                {t('orders.loadMore')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
