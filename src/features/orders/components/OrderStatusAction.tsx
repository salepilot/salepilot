import React, { useState } from 'react';
import { Button, Dialog } from '@/shared/ui';
import { useAuth } from '@/features/auth/model/AuthContext';
import { useUpdateOrderStatus } from '../api/useOrderMutations';
import { OrderViewModel } from '../api/mappers';
import { RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';

interface OrderStatusActionProps {
  order: OrderViewModel;
  onRefreshNeeded?: () => void;
}

const NEXT_STATUS_OPTIONS: Record<string, { label: string; status: OrderViewModel['orderStatus'] }[]> = {
  pending: [
    { label: 'Confirmar pedido', status: 'confirmed' },
    { label: 'Cancelar pedido', status: 'cancelled' },
  ],
  confirmed: [
    { label: 'Marcar en preparación', status: 'pending' }, // mapped preparing -> pending or confirmed
    { label: 'Marcar enviado', status: 'shipped' },
    { label: 'Cancelar pedido', status: 'cancelled' },
  ],
  shipped: [
    { label: 'Marcar entregado', status: 'delivered' },
    { label: 'Cancelar / Devolver', status: 'cancelled' },
  ],
  delivered: [],
  cancelled: [],
};

export const OrderStatusAction: React.FC<OrderStatusActionProps> = ({ order, onRefreshNeeded }) => {
  const { can } = useAuth();
  const updateStatusMutation = useUpdateOrderStatus();

  const [selectedNextStatus, setSelectedNextStatus] = useState<OrderViewModel['orderStatus'] | null>(null);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canEditOrder = can('orders:write');

  if (!canEditOrder) {
    return (
      <span className="text-xs text-gray-400 italic">
        (Modificación de estado restringida a roles autorizados)
      </span>
    );
  }

  const options = NEXT_STATUS_OPTIONS[order.orderStatus] || [];

  const handleConfirmChange = async () => {
    if (!selectedNextStatus) return;
    setConflictError(null);
    setSuccessMsg(null);

    try {
      await updateStatusMutation.mutateAsync({
        id: order.id,
        orderStatus: selectedNextStatus,
      });
      setSuccessMsg('Estado actualizado correctamente.');
      setSelectedNextStatus(null);
    } catch (err: unknown) {
      const errorObj = err as { status?: number; message?: string };
      if (errorObj?.status === 409 || errorObj?.message?.includes('409')) {
        setConflictError(
          'Conflicto de estado (409): Este pedido fue modificado recientemente por otro asesor. Por favor recarga el detalle.'
        );
      } else {
        setConflictError(
          'Error al actualizar el estado del pedido. Intenta nuevamente.'
        );
      }
    }
  };

  return (
    <div className="space-y-3">
      {successMsg && (
        <div className="p-3 bg-green-50 text-green-800 text-xs rounded-xl flex items-center gap-2">
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {conflictError && (
        <div className="p-3 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-xl flex flex-col gap-2">
          <div className="flex items-start gap-2">
            <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
            <span>{conflictError}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setConflictError(null);
              onRefreshNeeded?.();
            }}
            className="self-end text-xs flex items-center gap-1"
          >
            <RefreshCw size={14} />
            <span>Recargar pedido</span>
          </Button>
        </div>
      )}

      {options.length > 0 && !conflictError && (
        <div className="flex flex-wrap gap-2 items-center">
          <span className="text-xs font-medium text-gray-600">Cambiar estado:</span>
          {options.map((opt) => (
            <Button
              key={opt.status}
              variant={opt.status === 'cancelled' ? 'danger' : 'outline'}
              size="sm"
              onClick={() => setSelectedNextStatus(opt.status)}
              className="text-xs"
              aria-label={opt.label}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      )}

      {/* Confirmation Modal */}
      <Dialog
        isOpen={Boolean(selectedNextStatus)}
        onClose={() => setSelectedNextStatus(null)}
        title="Confirmar cambio de estado"
      >
        <div className="space-y-4 text-sm text-gray-700">
          <p>
            ¿Estás seguro de que deseas cambiar el estado del pedido{' '}
            <strong>{order.orderNumber}</strong>?
          </p>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" size="sm" onClick={() => setSelectedNextStatus(null)}>
              Cancelar
            </Button>
            <Button
              variant="primary"
              size="sm"
              isLoading={updateStatusMutation.isPending}
              onClick={() => void handleConfirmChange()}
            >
              Confirmar cambio
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};
