import type { components } from '@salepilot/contract';

type Schemas = components['schemas'];

export type IntegrationView = Schemas['Integration'];
export type IntegrationProvider = IntegrationView['provider'];
export type IntegrationStatus = IntegrationView['status'];
export type IntegrationErrorCode = NonNullable<IntegrationView['lastErrorCode']>;

export type CarrierProvider = 'servientrega' | 'coordinadora' | 'interrapidisimo';
export type InvoiceProvider = 'siigo' | 'alegra';

/** Para qué sirve cada proveedor: decide la función del plan, cómo se conecta y qué puede hacer sobre un pedido. */
export type IntegrationKind = 'shipping' | 'invoicing' | 'webhook' | 'store' | 'catalog';

/** Función del plan que exige conectar cada tipo (402 `feature_not_in_plan`). */
export type IntegrationFeature =
  | 'integrations.shipping'
  | 'integrations.invoicing'
  | 'connectors.custom_webhook'
  | 'integrations.catalog.meta'
  | 'integrations.catalog.google';

/** Credenciales ya descifradas, en la forma de cada proveedor. Solo existen en memoria durante una llamada al proveedor. */
export type ProviderSecrets =
  | { kind: 'carrier'; identifier: string; secret: string; accountCode: string | null }
  | { kind: 'alegra'; email: string; token: string }
  | { kind: 'siigo'; username: string; accessKey: string };

/**
 * Una integración del negocio. Los secretos viven cifrados por campo en `sealed` (el nombre del campo lleva el id de la integración: un valor
 * no se puede copiar a otra integración) y no salen nunca en una respuesta ni en un registro.
 */
export interface IntegrationRecord {
  id: string;
  tenantId: string;
  name: string;
  provider: IntegrationProvider;
  status: IntegrationStatus;
  lastErrorCode: IntegrationErrorCode | null;
  lastSyncAt: Date | null;
  /** Solo `custom_webhook`: no es un secreto. */
  endpointUrl: string | null;
  sealed: Record<string, string>;
  createdAt: Date;
  updatedAt: Date;
}

/** Datos del pedido que una transportadora necesita para crear la guía. */
export interface ShipmentRequest {
  reference: string;
  recipient: { name: string; phone: string };
  address: { line: string; city: string; department: string; notes: string | null };
  items: Array<{ description: string; quantity: number }>;
  declaredValueCop: number;
}

export type ShipmentResult =
  | { kind: 'created'; trackingNumber: string; trackingUrl: string | null }
  | { kind: 'rejected'; reason: string }
  | { kind: 'auth_failed' };

/** Datos del pedido que el proveedor de facturación necesita para emitir el documento. */
export interface InvoiceRequest {
  reference: string;
  /** Mismo valor en cada reintento del mismo intento: un corte de red no duplica el documento. */
  idempotencyKey: string;
  issuedAt: Date;
  buyer: { name: string; phone: string; address: { line: string; city: string; department: string } };
  items: Array<{ name: string; quantity: number; unitPriceCop: number; totalPriceCop: number }>;
  subtotalCop: number;
  taxAmountCop: number;
  shippingCostCop: number;
  totalCop: number;
}

export type InvoiceResult =
  | { kind: 'issued' | 'pending'; number: string | null; documentUrl: string | null }
  | { kind: 'rejected'; reason: string }
  | { kind: 'auth_failed' };
