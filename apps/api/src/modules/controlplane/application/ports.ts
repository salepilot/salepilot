import type { CpAccessClaims, CpPermission, CpRole, ImpersonationMode } from '@salepilot/auth-rbac';
import type { DesignDraftRecord, DesignTokens, DesignVersionRecord } from '../domain/design.js';
import type { FlagRecord } from '../domain/flags.js';
import type { ImpersonationRecord } from '../domain/impersonation.js';
import type { SandboxScenarios, SandboxState } from '../domain/sandbox.js';
import type { BannerRecord, PricingConfig, PricingRecord, PromotionRecord } from '../domain/commercial.js';
import type { CpUserRecord, TenantRole, UserListQuery } from '../domain/users.js';
import type { CpHealth, DailyCount, MetricsFilter, TimeWindow } from '../domain/metrics.js';
import type { AbuseBlockRecord, AbuseCounter, PlanKey, PlansConfig, PlansRecord, PrivacyRequestRecord, PrivacyStatus, SupportStatus, SupportTicketRecord } from '../domain/platform.js';
import type { CpTenantRecord, TenantListQuery, TenantSuspension } from '../domain/tenants.js';
import type { AuditEntry, AuditInput, CpAccountRecord, CpSessionRecord, MfaChallengeRecord } from '../domain/types.js';

export interface CpAccountStore {
  findByEmail(email: string): Promise<CpAccountRecord | null>;
  findById(id: string): Promise<CpAccountRecord | null>;
  list(): Promise<CpAccountRecord[]>;
  insert(account: CpAccountRecord): Promise<void>;
  /** Cambia rol y permisos extra; `null` si la cuenta no existe. */
  setRole(id: string, role: CpRole, extraPermissions: readonly CpPermission[]): Promise<CpAccountRecord | null>;
  /** Cuenta los SUPER_ADMIN activos (para no dejar el Control Plane sin nadie que lo administre). */
  countActiveSuperAdmins(): Promise<number>;
  /** Acepta el paso TOTP solo si es mayor que el último usado; atómico. */
  consumeTotpStep(id: string, step: number): Promise<boolean>;
}

export interface CpSessionStore {
  insert(session: CpSessionRecord): Promise<void>;
  findByTokenHash(tokenHash: string): Promise<CpSessionRecord | null>;
  /** Marca el refresh como usado solo si seguía sin usar ni revocar; `false` si otro ya lo usó (carrera o reutilización). */
  markUsed(id: string, now: Date): Promise<boolean>;
  revokeFamily(familyId: string, now: Date): Promise<void>;
  revokeAllForAccount(accountId: string, now: Date): Promise<void>;
}

export interface MfaChallengeStore {
  insert(challenge: MfaChallengeRecord): Promise<void>;
  /**
   * Cuenta un intento y devuelve el reto si seguía vigente, sin usar y por debajo del tope; `null` en otro caso.
   * Atómico: dos intentos a la vez no se saltan el tope.
   */
  registerAttempt(tokenHash: string, now: Date, maxAttempts: number): Promise<MfaChallengeRecord | null>;
  /** Marca el reto como usado; `false` si ya lo estaba. */
  consume(id: string): Promise<boolean>;
}

export interface AuditFilter {
  actorId?: string;
  action?: string;
  resourceType?: string;
  tenantId?: string;
  from?: Date;
  to?: Date;
}

/** Solo añade y lee: el puerto no ofrece modificar ni borrar registros (auditoría inmutable). */
export interface AuditStore {
  last(): Promise<AuditEntry | null>;
  /** Inserta con su `seq`; `false` si otra escritura ocupó esa posición (se reintenta con la nueva cola). */
  insert(entry: AuditEntry): Promise<boolean>;
  /** Del más reciente al más antiguo. `beforeSeq` pagina; trae `limit + 1` para saber si hay más. */
  list(filter: AuditFilter, beforeSeq: number | null, limit: number): Promise<AuditEntry[]>;
}

export type IdempotencyBegin =
  | { state: 'new' }
  | { state: 'in_progress' }
  | { state: 'mismatch' }
  | { state: 'done'; statusCode: number; body: unknown };

export interface IdempotencyStore {
  begin(key: string, requestHash: string, now: Date, expiresAt: Date): Promise<IdempotencyBegin>;
  complete(key: string, statusCode: number, body: unknown): Promise<void>;
  /** Libera la clave tras un fallo, para que el mismo intento pueda repetirse. */
  release(key: string): Promise<void>;
}

export interface CpAccessTokens {
  issue(account: { id: string; role: CpRole }): Promise<{ token: string; expiresIn: number }>;
  verify(token: string): Promise<CpAccessClaims | null>;
}

/**
 * Lectura de agregados para el dashboard. Devuelve solo conteos por día o totales: el puerto no expone filas de personas.
 * La implementación respeta el filtro (`tenantId`, `status`) en todos los métodos.
 */
export interface CpMetricsStore {
  /** Personas distintas con sesión iniciada o renovada cada día de la ventana (los días sin actividad pueden faltar). */
  activeUsersByDay(window: TimeWindow, filter: MetricsFilter): Promise<DailyCount[]>;
  /** Personas distintas con actividad en la ventana. */
  distinctActiveUsers(window: TimeWindow, filter: MetricsFilter): Promise<number>;
  /** De las personas activas en `base`, cuántas lo fueron también en `later`. */
  retainedUsers(base: TimeWindow, later: TimeWindow, filter: MetricsFilter): Promise<{ base: number; retained: number }>;
  signupsByDay(window: TimeWindow, filter: MetricsFilter): Promise<DailyCount[]>;
  messagesByDay(window: TimeWindow, filter: MetricsFilter): Promise<DailyCount[]>;
  ordersCount(window: TimeWindow, filter: MetricsFilter): Promise<number>;
  /** Negocios por estado, ya filtrados. */
  tenantCounts(filter: MetricsFilter): Promise<{ active: number; trial: number; suspended: number }>;
}

/** Estado de las dependencias del servicio para el indicador `health`. */
export interface CpHealthProbe {
  check(): Promise<CpHealth>;
}

export type { AuditInput };

/**
 * Negocios vistos desde el plano de control. Solo datos del negocio y agregados; la suspensión es un campo propio del
 * documento del negocio (no se deriva de la suscripción). Reactivar limpia la suspensión: no se borra ningún dato.
 */
export interface CpTenantStore {
  /** Búsqueda, filtro por estado, orden y paginación en el servidor. `total` cuenta todo el resultado, no la página. */
  list(query: TenantListQuery): Promise<{ items: CpTenantRecord[]; total: number }>;
  get(id: string): Promise<CpTenantRecord | null>;
  /** Marca la suspensión solo si el negocio no la tenía (atómico); `conflict` si ya estaba suspendido. */
  suspend(id: string, suspension: TenantSuspension): Promise<'ok' | 'conflict' | 'not_found'>;
  /** Limpia la suspensión solo si la tenía (atómico); `conflict` si ya estaba activo. */
  activate(id: string): Promise<'ok' | 'conflict' | 'not_found'>;
  /** Revoca los refresh tokens del negocio (cierra sus sesiones). */
  revokeSessions(tenantId: string, now: Date): Promise<void>;
}

/**
 * Personas de los negocios vistas desde el plano de control. Solo lo necesario para administrar: nombre, correo (que el caso
 * de uso enmascara), pertenencias y última actividad. Nunca contraseñas, tokens ni datos de clientes finales.
 */
export interface CpUserStore {
  /** Búsqueda, filtros y paginación en el servidor. `total` cuenta todo el resultado. */
  list(query: UserListQuery): Promise<{ items: CpUserRecord[]; total: number }>;
  get(userId: string): Promise<CpUserRecord | null>;
  /** Cambia el rol de la pertenencia; `not_found` si la persona no pertenece al negocio. */
  setRole(userId: string, tenantId: string, role: TenantRole): Promise<'ok' | 'not_found'>;
  /** Propietarios activos del negocio (para no dejarlo sin ninguno). */
  countActiveOwners(tenantId: string): Promise<number>;
  /** Cierra todas las sesiones de la persona (refresh tokens revocados). Nada se borra. */
  revokeSessions(userId: string, now: Date): Promise<void>;
  /** Nombre del negocio y si está suspendido; `null` si no existe. */
  tenantInfo(tenantId: string): Promise<{ name: string; suspended: boolean } | null>;
}

/** Invitación a un negocio: la implementa `compose.ts` sobre el módulo de equipo (un módulo no importa los internos de otro). */
export interface CpInviteGateway {
  invite(input: { tenantId: string; email: string; role: Exclude<TenantRole, 'owner'>; inviterLabel: string }): Promise<
    { outcome: 'sent'; invitationId: string } | { outcome: 'already_member' | 'pending' | 'tenant_not_found' }
  >;
}

/** Códigos de un solo uso para abrir el panel suplantado. Solo se guarda el hash: un volcado de la base no sirve. */
export interface CpHandoffStore {
  insert(entry: { codeHash: string; impersonationId: string; expiresAt: Date }): Promise<void>;
  /** Consume el código solo si seguía sin usar y vigente (atómico): un segundo intento recibe `null`. */
  consume(codeHash: string, now: Date): Promise<{ impersonationId: string } | null>;
}

export interface CpImpersonationStore {
  insert(record: ImpersonationRecord): Promise<void>;
  find(id: string): Promise<ImpersonationRecord | null>;
  /** La suplantación vigente de la cuenta (a lo sumo una). */
  findLiveByActor(accountId: string, now: Date): Promise<ImpersonationRecord | null>;
  /** Termina la suplantación solo si seguía abierta; `false` si ya había terminado. */
  end(id: string, now: Date): Promise<boolean>;
  /** Termina todas las abiertas de la cuenta (nuevo inicio, baja o cambio de rol). */
  endAllForActor(accountId: string, now: Date): Promise<number>;
}

/** Emite el token del panel de la persona suplantada: lo implementa `compose.ts` con el servicio de acceso del panel. */
export interface CpPanelTokens {
  issueImpersonated(input: {
    userId: string;
    tenantId: string;
    role: TenantRole;
    impersonation: { id: string; mode: ImpersonationMode; actorId: string };
    ttlSeconds: number;
  }): Promise<{ token: string; expiresIn: number }>;
}

export interface CpFlagStore {
  /** Solo las banderas que alguien cambió; el resto toma su valor del catálogo. */
  list(): Promise<FlagRecord[]>;
  get(key: string): Promise<FlagRecord | null>;
  /**
   * Guarda la bandera si la versión guardada es `expectedVersion` (1 si nunca se guardó); atómico.
   * `conflict` si otra persona la cambió antes.
   */
  save(record: Omit<FlagRecord, 'version' | 'updatedAt'>, expectedVersion: number, now: Date): Promise<'ok' | 'conflict'>;
}

/** Negocios etiquetados como de pruebas (campo `sandbox` de su documento). */
export interface CpSandboxTenantStore {
  get(tenantId: string): Promise<{ id: string; name: string; sandbox: boolean } | null>;
  list(): Promise<Array<{ id: string; name: string }>>;
  setLabel(tenantId: string, sandbox: boolean): Promise<boolean>;
}

/** Suscripción de un negocio de pruebas. La implementa `compose.ts` sobre el módulo de planes. */
export interface CpSandboxSubscriptionPort {
  stateOf(tenantId: string): Promise<SandboxState>;
  /** `true` si la cobra la pasarela (no se etiqueta ni se toca). */
  isGatewayManaged(tenantId: string): Promise<boolean>;
  setState(tenantId: string, state: SandboxState): Promise<void>;
  /** Prueba nueva y sin cupos extra. */
  reset(tenantId: string): Promise<void>;
}

export interface CpSandboxStore {
  get(accountId: string): Promise<SandboxScenarios | null>;
  put(accountId: string, scenarios: SandboxScenarios, now: Date): Promise<void>;
}

/** Salud de las dependencias del servicio, una a una, con su latencia. */
export interface CpHealthChecks {
  run(): Promise<Array<{ name: string; status: 'ok' | 'degraded' | 'down'; latencyMs: number }>>;
}

export interface CpDesignStore {
  getDraft(accountId: string): Promise<DesignDraftRecord | null>;
  /** Guarda el borrador si su versión es `expectedVersion` (0 si no existe); atómico. */
  saveDraft(accountId: string, tokens: DesignTokens, baseVersionId: string | null, expectedVersion: number, now: Date): Promise<DesignDraftRecord | 'conflict'>;
  activeVersionId(): Promise<string | null>;
  setActiveVersionId(id: string | null): Promise<void>;
  insertVersion(version: DesignVersionRecord): Promise<void>;
  getVersion(id: string): Promise<DesignVersionRecord | null>;
  /** De la más reciente a la más antigua. */
  listVersions(limit: number): Promise<DesignVersionRecord[]>;
}

/** Precios vigentes de los planes de pago. `null` mientras nadie los cambió (rigen los del catálogo). */
export interface CpPricingStore {
  get(): Promise<PricingRecord | null>;
  /** Guarda si la versión vigente es `expectedVersion` (1 si nunca se guardó); atómico. */
  save(config: PricingConfig, expectedVersion: number, now: Date): Promise<'ok' | 'conflict'>;
}

export interface CpPromotionStore {
  /** De la más reciente a la más antigua. */
  list(): Promise<PromotionRecord[]>;
  get(id: string): Promise<PromotionRecord | null>;
  count(): Promise<number>;
  insert(record: PromotionRecord): Promise<void>;
  /** Guarda si la versión guardada es `expectedVersion`; atómico. */
  save(record: PromotionRecord, expectedVersion: number): Promise<'ok' | 'conflict'>;
}

export interface CpBannerStore {
  list(): Promise<BannerRecord[]>;
  get(id: string): Promise<BannerRecord | null>;
  count(): Promise<number>;
  insert(record: BannerRecord): Promise<void>;
  save(record: BannerRecord, expectedVersion: number): Promise<'ok' | 'conflict'>;
}

export type BillingLimitKey = 'messages_month' | 'channels' | 'seats' | 'connectors' | 'ai_tokens' | 'import_rows_per_job' | 'bookings_month' | 'booking.professionals';

export interface BillingOverviewData {
  tenantId: string;
  subscription: {
    plan: 'free' | 'pro' | 'business';
    status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'trial_expired';
    billingInterval: 'month' | 'year' | null;
    trialEndsAt: Date | null;
    currentPeriodEnd: Date | null;
    cancelAtPeriodEnd: boolean;
    subscribedAt: Date | null;
    priceCop: number | null;
    nextPriceCop: number | null;
    manual: boolean;
    trialExtensions: number;
  };
  limits: Record<BillingLimitKey, number>;
  usage: Record<BillingLimitKey, number>;
  grants: Array<{ id: string; limitKey: BillingLimitKey; extra: number; expiresAt: Date; reason: string; grantedByRole: string; createdAt: Date; active: boolean }>;
  policy: { maxTrialExtensions: number; maxTrialExtensionDays: number; maxManualPeriodDays: number };
}

/**
 * Facturación de un negocio. La implementa `compose.ts` sobre el módulo de planes (que es dueño de las suscripciones y de
 * los cupos): el Control Plane no toca sus colecciones.
 */
export interface CpBillingPort {
  overview(tenantId: string): Promise<BillingOverviewData>;
  extendTrial(tenantId: string, days: number): Promise<Date>;
  setPlan(tenantId: string, plan: 'pro' | 'business', periodDays: number): Promise<Date>;
  grantQuota(tenantId: string, input: { limitKey: BillingLimitKey; extra: number; expiresAt: Date; reason: string; grantedByRole: string }): Promise<{ id: string }>;
  revokeQuota(tenantId: string, grantId: string): Promise<void>;
}

/* ───────────────────────────── Administración de la plataforma (OC21) ───────────────────────────── */

/** Cupos y funciones de los planes. `null` mientras nadie los cambió (rigen los del catálogo). */
export interface CpPlansStore {
  get(): Promise<PlansRecord | null>;
  /** Guarda si la versión vigente es `expectedVersion` (1 si nunca se guardó); atómico. */
  save(config: PlansConfig, expectedVersion: number, now: Date): Promise<'ok' | 'conflict'>;
}

/** Cuántos negocios afectaría un cambio de plan. La implementa `compose.ts` sobre el módulo de planes. */
export interface CpPlanImpactPort {
  /** Negocios del plan cuyo consumo de `key` supera `limit`. */
  tenantsOverLimit(planId: PlanKey, key: string, limit: number): Promise<number>;
  tenantsOnPlan(planId: PlanKey): Promise<number>;
}

export interface CpJobRunInfo {
  name: string;
  lastRunAt: Date;
  status: 'completed' | 'failed' | 'skipped';
  durationMs: number;
  error: string | null;
  trigger: 'cron' | 'manual';
  summary: Record<string, string | number | boolean>;
}

/** Trabajos programados vistos desde el Control Plane. La implementa `compose.ts` sobre el sistema de trabajos. */
export interface CpJobsPort {
  names(): string[];
  lastRuns(): Promise<CpJobRunInfo[]>;
  queueCounts(): Promise<{ queued: number; running: number; failed: number }>;
  /** Ejecuta el trabajo como corrida manual; un fallo del trabajo se devuelve como `failed`, no se lanza. */
  run(name: string): Promise<{ status: 'completed' | 'failed' | 'skipped'; durationMs: number; error: string | null }>;
}

export interface CpMailBudgetPort {
  /** Correos enviados en las últimas 24 horas y el tope diario. `bookings` es `null` mientras no se cuenten. */
  snapshot(now: Date): Promise<{ limit: number; codes: number; invitations: number; bookings: number | null }>;
}

export interface WebhookFailureRecord {
  id: string;
  provider: 'payments' | 'meta';
  at: Date;
  status: number;
  reason: 'invalid_signature' | 'bad_payload' | 'unknown_tenant' | 'rate_limited' | 'server_error' | 'unavailable';
  tenantId: string | null;
  retryable: boolean;
}

export interface CpWebhookFailureStore {
  insert(record: WebhookFailureRecord): Promise<void>;
  recent(limit: number): Promise<WebhookFailureRecord[]>;
  countSince(since: Date): Promise<number>;
}

export interface TenantOverviewData {
  channels: Array<{ type: 'whatsapp' | 'instagram' | 'messenger' | 'webchat'; status: 'connected' | 'needs_attention' | 'disconnected'; statusReason: string | null; connectedAt: Date; lastSyncAt: Date | null }>;
  storeStatus: 'none' | 'draft' | 'published' | 'suspended';
  integrations: Array<{ provider: string; status: 'connected' | 'syncing' | 'sync_error' | 'disconnected'; lastErrorCode: string | null; lastSyncAt: Date | null }>;
}

/** Estados (nunca datos de clientes finales ni credenciales) de canales, tienda e integraciones de un negocio. */
export interface CpTenantOverviewPort {
  read(tenantId: string): Promise<TenantOverviewData>;
}

export interface CpPrivacyStore {
  list(filter: { status: PrivacyStatus | null; tenantId: string | null }, limit: number): Promise<PrivacyRequestRecord[]>;
  get(id: string): Promise<PrivacyRequestRecord | null>;
  insert(record: PrivacyRequestRecord): Promise<void>;
  /** Cierra solo si seguía pendiente (atómico); `false` si otra persona ya la cerró. */
  close(id: string, update: { status: 'done' | 'rejected'; attendedAt: Date; attendedBy: { accountId: string; role: string }; evidence: string }): Promise<boolean>;
}

export interface CpSupportStore {
  list(status: SupportStatus | null, limit: number): Promise<SupportTicketRecord[]>;
  get(id: string): Promise<SupportTicketRecord | null>;
  count(): Promise<number>;
  insert(record: SupportTicketRecord): Promise<void>;
  save(record: SupportTicketRecord, expectedVersion: number): Promise<'ok' | 'conflict'>;
}

export interface CpAbuseStore {
  /** Conteos por origen y por negocio desde `since`. */
  counters(since: Date): Promise<AbuseCounter[]>;
  /** Bloqueos creados desde `since` (vigentes o no), del más reciente al más antiguo. */
  blocks(since: Date): Promise<AbuseBlockRecord[]>;
  getBlock(id: string): Promise<AbuseBlockRecord | null>;
  findActiveBlock(subjectId: string, now: Date): Promise<AbuseBlockRecord | null>;
  countActiveBlocks(now: Date): Promise<number>;
  insertBlock(record: AbuseBlockRecord): Promise<void>;
  /** Libera solo si seguía vigente (atómico). */
  releaseBlock(id: string, now: Date): Promise<boolean>;
}
