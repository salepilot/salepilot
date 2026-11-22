import type { CatalogConfig } from '../domain/catalog.js';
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
  ensureTrial(tenantId: string, startedAt: Date, trialEndsAt: Date): Promise<SubscriptionRecord>;
  /** Fecha de alta del negocio, para los negocios anteriores al módulo de planes. */
  tenantCreatedAt(tenantId: string): Promise<Date | null>;
  setCancelAtPeriodEnd(tenantId: string, value: boolean): Promise<void>;
}

/** Consumo actual por métrica. Cada módulo que mide algo se conecta en `compose.ts`; lo que no mide cuenta 0. */
export interface UsageSource {
  current(tenantId: string, now: Date): Promise<Readonly<Record<string, number>>>;
}

/** Catálogo guardado: la parte editable, su versión (para If-Match) y quién lo cambió por última vez. */
export interface StoredCatalog {
  config: CatalogConfig;
  version: number;
  updatedAt: Date;
  updatedByRole: string;
}

/**
 * Almacén del catálogo de planes. Un solo documento global versionado: mientras no exista, rigen los valores por defecto
 * de `catalog.ts` (versión 0).
 */
export interface CatalogStore {
  load(): Promise<StoredCatalog | null>;
  /**
   * Guarda `config` solo si la versión vigente es `expectedVersion` (0 si nunca se guardó); atómico.
   * Devuelve lo guardado (versión + 1) o `null` si otra edición se adelantó.
   */
  save(config: CatalogConfig, meta: { updatedAt: Date; updatedByRole: string }, expectedVersion: number): Promise<StoredCatalog | null>;
}
