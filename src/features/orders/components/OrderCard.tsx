import React from 'react';
import { Card, Button } from '@/shared/ui';
import { OrderStatusBadge } from './OrderStatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import { OrderViewModel } from '../api/mappers';
import { ChevronRight, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';

interface OrderCardProps {
  order: OrderViewModel;
  onSelect?: (order: OrderViewModel) => void;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order, onSelect }) => {
  return (
    <Card className="p-4 flex flex-col justify-between space-y-3 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start gap-2">
        <div>
          <span className="text-xs font-mono font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
            {order.orderNumber}
          </span>
          <h3 className="font-semibold text-gray-900 text-sm mt-1">{order.customerName}</h3>
        </div>
        <div className="flex flex-col items-end gap-1">
          <OrderStatusBadge status={order.orderStatus} />
          <PaymentStatusBadge status={order.paymentStatus} />
        </div>
      </div>

      <div className="flex justify-between items-center pt-2 border-t border-gray-100">
        <div>
          <span className="text-xs text-gray-400 block">Total</span>
          <span className="font-bold text-base text-gray-900">{order.total.formatted}</span>
        </div>

        <div className="flex items-center gap-2">
          {order.channel && (
            <Link
              to={`/conversations?orderId=${order.id}`}
              className="p-2 text-gray-500 hover:text-primary rounded-lg bg-gray-50 hover:bg-gray-100 transition-colors"
              title="Ir a conversación de origen"
              aria-label="Ir a conversación de origen"
            >
              <MessageSquare size={16} />
            </Link>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={() => onSelect?.(order)}
            className="flex items-center gap-1 text-xs"
            aria-label={`Ver detalle de pedido ${order.orderNumber}`}
          >
            <span>Ver</span>
            <ChevronRight size={14} />
          </Button>
        </div>
      </div>
    </Card>
  );
};
