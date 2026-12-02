import type { PlanId, PriceBook } from '../domain/catalog.js';
import type { QuotaGrantRecord } from '../domain/adminPolicy.js';
import type { PaidPeriod, BillingCharge, ChargeStatus } from '../domain/billing.js';
import type { PaidTier } from '../domain/catalog.js';
import type { SubscriptionRecord } from '../domain/subscription.js';

/** Campos de estado que el sandbox puede forzar; ningún dato de pago. */
export interface ForcedSubscriptionFields {
  planId: PlanId;
  status: SubscriptionRecord['status'];
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  subscribedAt: Date | null;
  billingInterval: SubscriptionRecord['billingInterval'];
  cancelAtPeriodEnd: boolean;
  manual: boolean;
  trialExtensions: number;
}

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
   * Fija el plan y el periodo que dio un cobro aprobado (activa la suscripción de pago). Compare-and-set por cobro: `false` si ese
   * cobro ya estaba aplicado (evento repetido o simultáneo).
   */
  applyPaidPeriod(tenantId: string, chargeId: string, period: PaidPeriod): Promise<boolean>;
  /** La pasarela anuló el cobro que dio el último periodo: la suscripción termina ahora. `false` si ya no era el último cobro. */
  revokeCharge(tenantId: string, chargeId: string, now: Date): Promise<boolean>;
  /** Programa (o con `null` cancela) el cambio a un plan más bajo al final del periodo. */
  setPendingPlan(tenantId: string, pendingPlan: PaidTier | null, pendingChangeAt: Date | null): Promise<void>;
  /** Marca que ya se avisó la renovación de ese fin de periodo; `false` si ya estaba marcado (atómico). */
  markRenewalNotice(tenantId: string, periodEnd: Date): Promise<boolean>;
  /** Suscripciones de pago de la pasarela cuyo fin de periodo cae en [from, to), sin cancelación programada. Recorrido global. */
  listRenewalCandidates(from: Date, to: Date, limit: number): Promise<SubscriptionRecord[]>;
  /**
   * Fija el nuevo fin de la prueba y la deja en curso, solo si el negocio no paga y no llegó al máximo de extensiones
   * (atómico, cuenta la extensión). `false` si la condición ya no se cumple.
   */
  extendTrial(tenantId: string, trialEndsAt: Date, maxExtensions: number): Promise<boolean>;
  /** Asigna un plan de pago a mano (sin cobro) salvo que ya lo cobre la pasarela (atómico). `false` si lo cobra la pasarela. */
  setManualPlan(tenantId: string, input: { planId: PlanId; subscribedAt: Date; currentPeriodEnd: Date }): Promise<boolean>;
  /**
   * Sobrescribe los campos de estado de la suscripción. SOLO lo usa el sandbox del Control Plane sobre un negocio etiquetado como
   * de pruebas (el caso de uso lo comprueba): nunca sobre un negocio real.
   */
  forceState(tenantId: string, fields: ForcedSubscriptionFields): Promise<void>;
}

/** Cobros de suscripción. Toda consulta por negocio lleva `tenantId`; la referencia es única en toda la plataforma. */
export interface ChargeStore {
  /** `exists` si la clave de idempotencia ya se usó en el negocio, la referencia ya existe o ya hay un cobro `pending`. */
  insert(charge: BillingCharge): Promise<'created' | 'exists'>;
  findByKey(tenantId: string, idempotencyKey: string): Promise<BillingCharge | null>;
  findPending(tenantId: string): Promise<BillingCharge | null>;
  /** Por referencia, sin importar el negocio: es la llave con la que el webhook (sin sesión) llega al negocio. */
  findByReference(reference: string): Promise<BillingCharge | null>;
  /** `pending` → `expired`. `false` si ya no estaba pendiente. */
  expire(tenantId: string, id: string, now: Date): Promise<boolean>;
  /**
   * Registra lo que informó la pasarela. Compare-and-set: solo si el estado actual sigue siendo `from`; `false` si otro evento
   * ya lo cambió.
   */
  resolve(tenantId: string, id: string, from: ChargeStatus, to: ChargeStatus, transactionId: string, now: Date): Promise<boolean>;
  /** Marca el cobro como aplicado a la suscripción. */
  markApplied(tenantId: string, id: string, now: Date): Promise<void>;
  /** Pendientes cuyo vencimiento ya pasó, de todos los negocios. Recorrido global (trabajo programado). */
  listExpired(now: Date, limit: number): Promise<BillingCharge[]>;
  /** Más recientes primero. */
  list(tenantId: string, limit: number): Promise<BillingCharge[]>;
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
