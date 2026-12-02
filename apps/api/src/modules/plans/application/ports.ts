import type { PriceBook } from '../domain/catalog.js';
import type { SubscriptionRecord } from '../domain/subscription.js';

export interface Clock {
  now(): Date;
}

export interface SubscriptionStore {
  find(tenantId: string): Promise<SubscriptionRecord | null>;
  /**
   * Crea la prueba del negocio si no existe y devuelve la suscripción. Atómica e idempotente por `tenantId`:
   * repetir el alta o dos lecturas simultáneas no crean dos suscripciones ni reinician la prueba.
   */
  ensureTrial(tenantId: string, startedAt: Date): Promise<SubscriptionRecord>;
  /** Fecha de alta del negocio, para los negocios anteriores al módulo de planes. */
  tenantCreatedAt(tenantId: string): Promise<Date | null>;
  setCancelAtPeriodEnd(tenantId: string, value: boolean): Promise<void>;
}

/** Precios y promociones vigentes. Lo implementa `compose.ts` con lo que fija el Control Plane (con caché corta). */
export interface PriceSource {
  current(now: Date): Promise<PriceBook>;
}

/** Consumo actual por métrica. Cada módulo que mide algo se conecta en `compose.ts`; lo que no mide cuenta 0. */
export interface UsageSource {
  current(tenantId: string, now: Date): Promise<Readonly<Record<string, number>>>;
}
