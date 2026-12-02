import type { PlanId, PriceBook } from '../domain/catalog.js';
import type { QuotaGrantRecord } from '../domain/adminPolicy.js';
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
  /**
   * Fija el nuevo fin de la prueba y la deja en curso, solo si el negocio no paga y no llegó al máximo de extensiones
   * (atómico, cuenta la extensión). `false` si la condición ya no se cumple.
   */
  extendTrial(tenantId: string, trialEndsAt: Date, maxExtensions: number): Promise<boolean>;
  /** Asigna un plan de pago a mano (sin cobro) salvo que ya lo cobre la pasarela (atómico). `false` si lo cobra la pasarela. */
  setManualPlan(tenantId: string, input: { planId: PlanId; subscribedAt: Date; currentPeriodEnd: Date }): Promise<boolean>;
}

/** Cupos extra temporales por negocio (los concede el Control Plane). */
export interface QuotaGrantStore {
  list(tenantId: string): Promise<QuotaGrantRecord[]>;
  insert(grant: QuotaGrantRecord): Promise<void>;
  /** Retira el cupo solo si seguía vigente (atómico); `false` si ya estaba retirado, vencido o no es de ese negocio. */
  revoke(tenantId: string, grantId: string, now: Date): Promise<boolean>;
  countActive(tenantId: string, now: Date): Promise<number>;
}

/** Precios y promociones vigentes. Lo implementa `compose.ts` con lo que fija el Control Plane (con caché corta). */
export interface PriceSource {
  current(now: Date): Promise<PriceBook>;
}

/** Consumo actual por métrica. Cada módulo que mide algo se conecta en `compose.ts`; lo que no mide cuenta 0. */
export interface UsageSource {
  current(tenantId: string, now: Date): Promise<Readonly<Record<string, number>>>;
}
