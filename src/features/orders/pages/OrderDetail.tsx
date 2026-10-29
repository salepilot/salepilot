import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useOrder } from '../api/useOrders';
import { Card, Button } from '@/shared/ui';
import { MaskedValue } from '@/shared/ui/molecules';
import { OrderStatusBadge, PaymentStatusBadge, OrderStatusAction, OrderTimeline } from '../components';
import { ArrowLeft, MessageSquare, Copy, Check, MapPin, CreditCard, ShoppingBag } from 'lucide-react';

export const OrderDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: order, isLoading, error, refetch } = useOrder(id);
  const [copiedPaymentLink, setCopiedPaymentLink] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-4xl mx-auto p-4 animate-pulse">
        <div className="h-8 bg-gray-200 rounded-xl w-48" />
        <div className="h-64 bg-gray-200 rounded-2xl w-full" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-4xl mx-auto p-4 text-center space-y-4">
        <Card className="p-8 text-center space-y-4">
          <h2 className="text-xl font-bold text-gray-800">Pedido no encontrado</h2>
          <p className="text-sm text-gray-500">
            No se pudo encontrar la información del pedido especificado.
          </p>
          <Button variant="outline" onClick={() => navigate('/orders')}>
            Volver a pedidos
          </Button>
        </Card>
      </div>
    );
  }

  const handleCopyPaymentLink = () => {
    const fakeLink = `${window.location.origin}/checkout/pay/${order.orderNumber}`;
    void navigator.clipboard.writeText(fakeLink);
    setCopiedPaymentLink(true);
    setTimeout(() => setCopiedPaymentLink(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-20">
      {/* Header & Back Button */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/orders')}
            className="p-2 rounded-xl"
            aria-label="Volver a la lista de pedidos"
          >
            <ArrowLeft size={18} />
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-gray-900">Pedido {order.orderNumber}</h1>
              <OrderStatusBadge status={order.orderStatus} />
              <PaymentStatusBadge status={order.paymentStatus} />
            </div>
            <p className="text-xs text-gray-500">
              Registrado el {new Date(order.createdAt).toLocaleDateString('es-CO')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Link
            to={`/conversations?q=${encodeURIComponent(order.orderNumber)}`}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-primary bg-indigo-50 hover:bg-indigo-100 rounded-xl transition-colors"
          >
            <MessageSquare size={16} />
            <span>Ver conversación</span>
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={handleCopyPaymentLink}
            className="flex items-center gap-1.5"
            aria-label="Copiar enlace de pago"
          >
            {copiedPaymentLink ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
            <span>{copiedPaymentLink ? 'Enlace copiado' : 'Copiar enlace de pago'}</span>
          </Button>
        </div>
      </div>

      {/* Main Order Info Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Customer & Delivery Info */}
        <div className="md:col-span-2 space-y-6">
          {/* Customer & Shipping */}
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-2">
              <MapPin size={18} className="text-primary" />
              <span>Cliente y Datos de Entrega</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-xs text-gray-400 block font-medium">Cliente</span>
                <span className="font-semibold text-gray-900">{order.customerName}</span>
              </div>

              {order.customerPhone && (
                <div>
                  <span className="text-xs text-gray-400 block font-medium">Teléfono</span>
                  <MaskedValue value={order.customerPhone} type="phone" />
                </div>
              )}

              {order.shippingAddress && (
                <div className="sm:col-span-2 bg-gray-50 p-3 rounded-xl border border-gray-100 space-y-1">
                  <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider block">
                    Dirección de Envío
                  </span>
                  <p className="text-gray-900 font-medium">{order.shippingAddress.address}</p>
                  <p className="text-xs text-gray-500">
                    {order.shippingAddress.city}
                    {order.shippingAddress.department ? `, ${order.shippingAddress.department}` : ''},{' '}
                    {order.shippingAddress.country}
                  </p>
                </div>
              )}
            </div>
          </Card>

          {/* Order Items Table */}
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-2">
              <ShoppingBag size={18} className="text-primary" />
              <span>Productos del Pedido</span>
            </h2>

            <div className="divide-y divide-gray-100">
              {order.items.length === 0 ? (
                <p className="text-sm text-gray-400 italic py-2">No hay items registrados.</p>
              ) : (
                order.items.map((item, idx) => (
                  <div key={item.productId || idx} className="py-3 flex justify-between items-center text-sm">
                    <div>
                      <p className="font-semibold text-gray-900">{item.productName}</p>
                      <p className="text-xs text-gray-400 font-mono">SKU: {item.sku}</p>
                      <p className="text-xs text-gray-500">
                        Cantidad: <span className="font-bold text-gray-900">{item.quantity}</span> x{' '}
                        {item.unitPrice.formatted}
                      </p>
                    </div>
                    <span className="font-bold text-gray-900">{item.subtotal.formatted}</span>
                  </div>
                ))
              )}
            </div>

            {/* Totals Summary */}
            <div className="bg-gray-50 p-4 rounded-xl space-y-2 border border-gray-100 text-sm">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal:</span>
                <span>{order.subtotal.formatted}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Impuestos / IVA:</span>
                <span>{order.tax.formatted}</span>
              </div>
              <div className="flex justify-between text-base font-bold text-gray-900 pt-2 border-t border-gray-200">
                <span>Total Final (COP):</span>
                <span className="text-primary text-lg">{order.total.formatted}</span>
              </div>
            </div>
          </Card>

          {/* Status Transitions Section */}
          <Card className="p-5 space-y-3">
            <h2 className="font-semibold text-base text-gray-900 border-b border-gray-100 pb-2">
              Gestión de Estado
            </h2>
            <OrderStatusAction order={order} onRefreshNeeded={() => void refetch()} />
          </Card>
        </div>

        {/* Right Column: Payment & Timeline */}
        <div className="space-y-6">
          {/* Payment Details */}
          <Card className="p-5 space-y-3">
            <h2 className="font-semibold text-base text-gray-900 flex items-center gap-2 border-b border-gray-100 pb-2">
              <CreditCard size={18} className="text-primary" />
              <span>Información de Pago</span>
            </h2>

            <div className="space-y-2 text-sm">
              <div>
                <span className="text-xs text-gray-400 block">Método de Pago</span>
                <span className="font-medium text-gray-800 capitalize">
                  {order.paymentMethod.replace(/_/g, ' ')}
                </span>
              </div>
              <div>
                <span className="text-xs text-gray-400 block">Estado del Pago</span>
                <PaymentStatusBadge status={order.paymentStatus} />
              </div>
            </div>
          </Card>

          {/* Timeline */}
          <Card className="p-5">
            <OrderTimeline order={order} />
          </Card>
        </div>
      </div>
    </div>
  );
};
