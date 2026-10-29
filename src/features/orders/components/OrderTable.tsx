import React from 'react';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, Button } from '@/shared/ui';
import { OrderStatusBadge } from './OrderStatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import { OrderViewModel } from '../api/mappers';
import { ChevronRight, MessageSquare } from 'lucide-react';
import { Link } from 'react-router-dom';

interface OrderTableProps {
  orders: OrderViewModel[];
  onSelectOrder?: (order: OrderViewModel) => void;
}

export const OrderTable: React.FC<OrderTableProps> = ({ orders, onSelectOrder }) => {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead scope="col">Número</TableHead>
          <TableHead scope="col">Cliente</TableHead>
          <TableHead scope="col">Estado Pedido</TableHead>
          <TableHead scope="col">Estado Pago</TableHead>
          <TableHead scope="col">Total</TableHead>
          <TableHead scope="col" className="text-right">
            Acciones
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((order) => (
          <TableRow key={order.id} className="hover:bg-gray-50/80 transition-colors">
            <TableCell className="font-mono font-bold text-xs text-gray-700">
              {order.orderNumber}
            </TableCell>
            <TableCell className="font-medium text-gray-900">{order.customerName}</TableCell>
            <TableCell>
              <OrderStatusBadge status={order.orderStatus} />
            </TableCell>
            <TableCell>
              <PaymentStatusBadge status={order.paymentStatus} />
            </TableCell>
            <TableCell className="font-bold text-gray-900">{order.total.formatted}</TableCell>
            <TableCell className="text-right">
              <div className="flex items-center justify-end gap-2">
                <Link
                  to={`/conversations?q=${encodeURIComponent(order.orderNumber)}`}
                  className="p-1.5 text-gray-400 hover:text-primary rounded-lg hover:bg-gray-100 transition-colors"
                  title="Ver conversación de origen"
                  aria-label={`Ver conversación de origen del pedido ${order.orderNumber}`}
                >
                  <MessageSquare size={16} />
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onSelectOrder?.(order)}
                  className="flex items-center gap-1 text-xs"
                  aria-label={`Ver detalle del pedido ${order.orderNumber}`}
                >
                  <span>Ver detalle</span>
                  <ChevronRight size={14} />
                </Button>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
};
