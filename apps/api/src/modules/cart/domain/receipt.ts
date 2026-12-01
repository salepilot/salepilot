import { formatCop } from '../../../shared/money.js';
import type { PlacedOrderView } from './types.js';

/** PROPUESTA (ajustable): acuses de recibo por día, por destinatario y por tienda; sin cuenta, el correo puede ser ajeno. */
export const RECEIPT_RATE_LIMITS = {
  recipient: { scope: 'receipt-recipient', limit: 5, windowSeconds: 86_400 },
  tenant: { scope: 'receipt-tenant', limit: 200, windowSeconds: 86_400 },
} as const;

export interface ReceiptSeller {
  businessName: string;
  companyName: string;
  nit: string;
  address: string;
  phone: string;
  supportEmail: string;
}

export interface ReceiptInput {
  order: PlacedOrderView;
  seller: ReceiptSeller;
  deliveryName: string;
  deliveryEta: string;
  paymentInstructions: string | null;
}

const PAYMENT_LABELS: Record<PlacedOrderView['paymentMethodKind'], string> = {
  hosted_redirect: 'Pago en línea',
  cash_on_delivery: 'Contra entrega',
  bank_transfer: 'Transferencia bancaria',
  cash_voucher: 'Pago en efectivo con recibo',
};

/**
 * Acuse de recibo del pedido (Ley 1480 de 2011, art. 50, lit. e): productos, precio total con impuestos y envío, forma de
 * pago, plazo de entrega y datos del vendedor. No incluye nada que haya escrito quien compra (nombre, dirección o notas):
 * como no hay cuenta, ese texto podría usarse para enviar mensajes a terceros.
 */
export const composeOrderReceipt = ({ order, seller, deliveryName, deliveryEta, paymentInstructions }: ReceiptInput): { subject: string; text: string } => {
  const lines = [
    `Recibimos tu pedido ${order.orderNumber} en ${seller.businessName}.`,
    '',
    'Productos:',
    ...order.items.map((item) => `- ${item.quantity} x ${item.name}: ${formatCop(item.totalPriceCop)}`),
    '',
    `Envío (${deliveryName}): ${formatCop(order.shippingCostCop)}`,
    `Total a pagar, con impuestos y envío: ${formatCop(order.totalCop)}`,
    `IVA incluido: ${formatCop(order.taxAmountCop)}`,
    `Forma de pago: ${PAYMENT_LABELS[order.paymentMethodKind]}`,
    ...(paymentInstructions ? [paymentInstructions] : []),
    `Plazo de entrega: ${deliveryEta}`,
    '',
    'Vendedor:',
    `${seller.companyName} · NIT ${seller.nit}`,
    `${seller.address} · ${seller.phone} · ${seller.supportEmail}`,
    '',
    'Para ejercer el derecho de retracto, pedir la garantía o presentar una petición o reclamo, escríbele al vendedor con el número de tu pedido.',
    'Este mensaje confirma que recibimos el pedido. No es una factura ni confirma el pago.',
  ];
  return { subject: `Recibimos tu pedido ${order.orderNumber} en ${seller.businessName}`, text: lines.join('\n') };
};
