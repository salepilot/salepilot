import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useOrdersList } from '../api/useOrders';
import { OrderFilters, OrderTable, OrderCard, CsvExportButton } from '../components';
import { Card, Button, Skeleton, EmptyState, ErrorState } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { OrderDetail } from './OrderDetail';
import { ShoppingBag, ChevronRight, LayoutGrid, List } from 'lucide-react';
import { OrderViewModel } from '../api/mappers';

export const Orders: React.FC = () => {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const [selectedOrder, setSelectedOrder] = useState<OrderViewModel | null>(null);

  const filters = {
    orderStatus: searchParams.get('status') || undefined,
    paymentStatus: searchParams.get('paymentStatus') || undefined,
    q: searchParams.get('q') || undefined,
  };

  const {
    data,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useOrdersList(filters);

  const allOrders = data?.pages.flatMap((p) => p.items) || [];

  if (selectedOrder) {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setSelectedOrder(null)}
          className="text-xs"
        >
          &larr; {t('orders.backToList')}
        </Button>
        <OrderDetail />
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <ShoppingBag className="text-primary" size={24} />
            <span>{t('orders.managementTitle')}</span>
          </h1>
          <p className="text-sm text-gray-500">
            {t('orders.managementSubtitle')}
          </p>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <CsvExportButton orders={allOrders} className="w-full sm:w-auto" />
        </div>
      </div>

      {/* Filters Bar */}
      <OrderFilters />

      {/* View Toggle Bar */}
      <div className="flex justify-between items-center bg-white p-3 rounded-2xl border border-gray-100 shadow-xs">
        <span className="text-xs text-gray-500 font-medium px-2">
          {allOrders.length} {t(allOrders.length === 1 ? 'orders.found_one' : 'orders.found_other')}
        </span>

        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'table' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
            }`}
            title={t('contacts.viewTable')}
            aria-label={t('contacts.viewTable')}
          >
            <List size={16} />
          </button>
          <button
            onClick={() => setViewMode('cards')}
            className={`p-1.5 rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'cards' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
            }`}
            title={t('contacts.viewCards')}
            aria-label={t('contacts.viewCards')}
          >
            <LayoutGrid size={16} />
          </button>
        </div>
      </div>

      {/* Content States */}
      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      ) : isError ? (
        <ErrorState
          title={t('orders.loadError')}
          description={t('orders.loadErrorDesc')}
          onRetry={() => void refetch()}
        />
      ) : allOrders.length === 0 ? (
        <EmptyState
          title={t('orders.emptyTitle')}
          description={t('orders.emptyDesc')}
        />
      ) : (
        <div className="space-y-4">
          {/* Mobile vs Desktop View */}
          <div className="block sm:hidden space-y-3">
            {allOrders.map((order) => (
              <OrderCard
                key={order.id}
                order={order}
                onSelect={(ord) => setSelectedOrder(ord)}
              />
            ))}
          </div>

          <div className="hidden sm:block">
            {viewMode === 'table' ? (
              <Card className="p-0 overflow-hidden border border-gray-100 shadow-xs">
                <OrderTable
                  orders={allOrders}
                  onSelectOrder={(ord) => setSelectedOrder(ord)}
                />
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {allOrders.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    onSelect={(ord) => setSelectedOrder(ord)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Cursor Pagination Button */}
          {hasNextPage && (
            <div className="flex justify-center pt-4">
              <Button
                variant="outline"
                onClick={() => void fetchNextPage()}
                isLoading={isFetchingNextPage}
                className="flex items-center gap-1 text-xs px-6"
              >
                <span>{t('orders.loadMore')}</span>
                <ChevronRight size={14} />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
