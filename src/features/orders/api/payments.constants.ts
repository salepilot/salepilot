import type { components } from '@/shared/api';

export type PaymentIncident = components['schemas']['PaymentIncident'];
export type PaymentIncidentKind = PaymentIncident['kind'];
export type PaymentIncidentStatus = PaymentIncident['status'];
export type OrderRefund = components['schemas']['OrderRefund'];
export type OrderRefundStatus = OrderRefund['status'];
export type RefundRequested = components['schemas']['PaymentRefundRequest'];

/** Filtro de estado de la lista de incidentes (`?status=`). `all` no envía filtro al servidor. */
export const INCIDENT_FILTERS = ['open', 'refund_requested', 'resolved', 'all'] as const;
export type IncidentFilter = (typeof INCIDENT_FILTERS)[number];
/** Lo que más importa al entrar: lo que todavía hay que atender. */
export const DEFAULT_INCIDENT_FILTER: IncidentFilter = 'open';

export const INCIDENT_PARAMS = { status: 'status' } as const;
export const INCIDENT_PAGE_SIZE = 20;
/** Clave de caché de la lista sin filtro de estado. */
export const ALL_INCIDENTS_KEY = 'all';

/** Incidentes en los que hay dinero de una persona que se puede devolver desde SalePilot; el servidor decide. */
export const REFUNDABLE_INCIDENT_KINDS: readonly PaymentIncidentKind[] = ['paid_on_cancelled', 'duplicate_payment'];

/** Estados de pago desde los que se puede pedir un reembolso (el servidor decide). */
export const REFUNDABLE_PAYMENT_STATUSES: readonly components['schemas']['Order']['paymentStatus'][] = ['paid', 'partially_refunded'];
/** Estados de pago que muestran el historial de reembolsos del pedido. */
export const REFUND_HISTORY_PAYMENT_STATUSES: readonly components['schemas']['Order']['paymentStatus'][] = ['paid', 'partially_refunded', 'refunded'];

/** Mismos límites que el servidor: el motivo queda en el historial para auditoría. */
export const REFUND_REASON = { min: 3, max: 200 } as const;
/** Tope de seguridad del monto (coincide con el servidor); el tope real es lo que queda por devolver. */
export const MAX_REFUND_PESOS = 10_000_000_000;

/** Códigos de error del servidor (identificadores, no texto visible). */
export const REFUND_ERROR_CODES = {
  exceedsBalance: 'refund_exceeds_balance',
  rejected: 'refund_rejected',
  notRefundable: 'not_refundable',
  limitReached: 'refund_limit_reached',
  keyReused: 'idempotency_key_reused',
  notConfigured: 'payment_not_configured',
} as const;

export const HTTP_STATUS = { forbidden: 403, paymentRequired: 402, tooManyRequests: 429, serverError: 500 } as const;
