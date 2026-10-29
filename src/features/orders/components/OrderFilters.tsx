import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { Input, Select, Button } from '@/shared/ui';
import { Search, FilterX } from 'lucide-react';

export const OrderFilters: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const setFilter = (key: string, value: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (value) {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }
    newParams.delete('cursor'); // Reset cursor pagination on filter change
    setSearchParams(newParams);
  };

  const clearFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const currentQ = searchParams.get('q') || '';
  const currentStatus = searchParams.get('status') || '';
  const currentPaymentStatus = searchParams.get('paymentStatus') || '';
  const currentChannel = searchParams.get('channel') || '';

  const hasActiveFilters = Boolean(currentQ || currentStatus || currentPaymentStatus || currentChannel);

  return (
    <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-xs space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Input
            placeholder="Buscar por # o cliente..."
            value={currentQ}
            onChange={(e) => setFilter('q', e.target.value)}
            className="w-full pl-9"
            aria-label="Buscar pedidos por número o cliente"
          />
          <Search size={16} className="absolute left-3 top-3 text-gray-400 pointer-events-none" />
        </div>

        <Select
          value={currentStatus}
          onChange={(e) => setFilter('status', e.target.value)}
          aria-label="Filtrar por estado del pedido"
          options={[
            { label: 'Todos los estados', value: '' },
            { label: 'Pendiente', value: 'pending_confirmation' },
            { label: 'Confirmado', value: 'confirmed' },
            { label: 'En preparación', value: 'preparing' },
            { label: 'Enviado', value: 'shipped' },
            { label: 'Entregado', value: 'delivered' },
            { label: 'Cancelado', value: 'cancelled' },
            { label: 'Devuelto / Reembolsado', value: 'returned' },
          ]}
        />

        <Select
          value={currentPaymentStatus}
          onChange={(e) => setFilter('paymentStatus', e.target.value)}
          aria-label="Filtrar por estado de pago"
          options={[
            { label: 'Todos los pagos', value: '' },
            { label: 'Pendiente', value: 'pending' },
            { label: 'Pagado', value: 'paid' },
            { label: 'Contra entrega', value: 'pay_on_delivery' },
            { label: 'Fallido / Expirado', value: 'failed' },
            { label: 'Reembolsado', value: 'refunded' },
          ]}
        />

        <Select
          value={currentChannel}
          onChange={(e) => setFilter('channel', e.target.value)}
          aria-label="Filtrar por canal"
          options={[
            { label: 'Todos los canales', value: '' },
            { label: 'WhatsApp', value: 'whatsapp' },
            { label: 'Instagram', value: 'instagram' },
            { label: 'Web Chat', value: 'web_chat' },
          ]}
        />
      </div>

      {hasActiveFilters && (
        <div className="flex justify-end pt-2 border-t border-gray-100">
          <Button
            variant="ghost"
            size="sm"
            onClick={clearFilters}
            className="text-xs text-gray-500 hover:text-red-600 flex items-center gap-1"
          >
            <FilterX size={14} />
            <span>Limpiar filtros</span>
          </Button>
        </div>
      )}
    </div>
  );
};
