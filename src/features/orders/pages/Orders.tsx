import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useOrdersList } from '../api/useOrders';
import { OrderFilters, OrderTable, OrderCard, CsvExportButton } from '../components';
import { Card, Button, Skeleton, EmptyState, ErrorState } from '@/shared/ui';
import { OrderDetail } from './OrderDetail';
import { ShoppingBag, ChevronRight, LayoutGrid, List } from 'lucide-react';
import { OrderViewModel } from '../api/mappers';

export const Orders: React.FC = () => {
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
          &larr; Volver a la lista de pedidos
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
            <span>Gestión de Pedidos</span>
          </h1>
          <p className="text-sm text-gray-500">
            Filtra, consulta y actualiza los pedidos de tu tienda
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
          {allOrders.length} {allOrders.length === 1 ? 'pedido encontrado' : 'pedidos encontrados'}
        </span>

        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setViewMode('table')}
            className={`p-1.5 rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'table' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
            }`}
            title="Vista de tabla"
            aria-label="Vista de tabla"
          >
            <List size={16} />
          </button>
          <button
            onClick={() => setViewMode('cards')}
            className={`p-1.5 rounded-lg text-xs font-medium transition-colors ${
              viewMode === 'cards' ? 'bg-white text-gray-900 shadow-xs' : 'text-gray-500 hover:text-gray-900'
            }`}
            title="Vista de tarjetas"
            aria-label="Vista de tarjetas"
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
          title="Error al cargar pedidos"
          description="Ocurrió un problema al obtener el listado de pedidos. Verifica tu conexión."
          onRetry={() => void refetch()}
        />
      ) : allOrders.length === 0 ? (
        <EmptyState
          title="No se encontraron pedidos"
          description="Intenta ajustando los filtros de búsqueda o el rango de fechas."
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
                <span>Cargar más pedidos</span>
                <ChevronRight size={14} />
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
