import React from 'react';
import { OrderViewModel } from '../api/mappers';
import { Clock, CheckCircle2, Truck, PackageCheck, AlertCircle } from 'lucide-react';

interface OrderTimelineProps {
  order: OrderViewModel;
}

export const OrderTimeline: React.FC<OrderTimelineProps> = ({ order }) => {
  const events = [
    {
      id: 'created',
      title: 'Pedido Creado',
      date: order.createdAt,
      status: 'completed',
      icon: <Clock size={16} className="text-primary" />,
      description: `Pedido ${order.orderNumber} registrado por el canal ${order.channel || 'web'}.`,
    },
    {
      id: 'payment',
      title: `Pago: ${order.paymentStatus}`,
      date: order.createdAt,
      status: order.paymentStatus === 'paid' ? 'completed' : 'pending',
      icon:
        order.paymentStatus === 'paid' ? (
          <CheckCircle2 size={16} className="text-emerald-600" />
        ) : (
          <AlertCircle size={16} className="text-amber-500" />
        ),
      description: `Método de pago: ${order.paymentMethod}. Estado actual: ${order.paymentStatus}.`,
    },
    {
      id: 'shipped',
      title: 'Envío',
      date: order.updatedAt,
      status: ['shipped', 'delivered'].includes(order.orderStatus) ? 'completed' : 'pending',
      icon: <Truck size={16} className="text-indigo-600" />,
      description: order.shippingAddress
        ? `Dirección de entrega: ${order.shippingAddress.address}, ${order.shippingAddress.city}.`
        : 'Entrega pendiente de programar.',
    },
    {
      id: 'delivered',
      title: 'Entrega Final',
      date: order.updatedAt,
      status: order.orderStatus === 'delivered' ? 'completed' : 'pending',
      icon: <PackageCheck size={16} className="text-emerald-600" />,
      description: order.orderStatus === 'delivered' ? 'Pedido completado con éxito.' : 'En espera de entrega al cliente.',
    },
  ];

  return (
    <div className="space-y-4">
      <h3 className="font-semibold text-gray-900 text-sm">Línea de Tiempo del Pedido</h3>
      <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-gray-200">
        {events.map((evt) => (
          <div key={evt.id} className="relative flex flex-col gap-0.5">
            <div className="absolute -left-6 top-0.5 p-1 bg-white rounded-full border border-gray-200 shadow-xs">
              {evt.icon}
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-sm text-gray-900">{evt.title}</span>
              <span className="text-xs text-gray-400">
                {evt.date ? new Date(evt.date).toLocaleDateString('es-CO') : ''}
              </span>
            </div>
            <p className="text-xs text-gray-500">{evt.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
