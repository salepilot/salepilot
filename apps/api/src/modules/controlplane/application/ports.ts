import type { JsonResponse } from '../../../shared/contractTypes.js';
import type { CpAccessClaims, CpPermission, CpRole } from '@salepilot/auth-rbac';
import type { CpHealth, DailyCount, MetricsFilter, TimeWindow } from '../domain/metrics.js';
import type { CpTenantRecord, TenantListQuery, TenantSuspension } from '../domain/tenants.js';
import type { FlagOverride, FlagRecord } from '../domain/flags.js';
import type { SandboxScenarios } from '../domain/sandbox.js';
import type { DesignDraftRecord, DesignTokens, DesignVersionRecord } from '../domain/design.js';
import type { CpUserRecord, TenantRole, UserListQuery } from '../domain/users.js';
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
  /** SUPER_ADMIN activos con TOTP enrolado (los que pueden entrar y administrar el plano). */
  countActiveSuperAdminsWithMfa(): Promise<number>;
  /**
   * Activa el segundo factor de una alta: solo si la cuenta sigue sin TOTP, habilitada y con la ventana vigente (atómico).
   * Guarda el paso usado, los hashes de los códigos de recuperación y cierra la ventana. `null` si no se cumplió.
   */
  activateTotp(
    id: string,
    input: { totpSecretEnc: string; step: number; recoveryCodeHashes: readonly string[] },
    now: Date,
  ): Promise<CpAccountRecord | null>;
  /** Retira un código de recuperación (por su hash) de forma atómica; devuelve cuántos quedan o `null` si no estaba. */
  consumeRecoveryCode(id: string, hash: string): Promise<number | null>;
  /** Sustituye los códigos de recuperación de una cuenta con TOTP activo; `false` si no tiene TOTP. */
  replaceRecoveryCodes(id: string, hashes: readonly string[]): Promise<boolean>;
  /** Quita TOTP y códigos y abre la ventana de alta hasta `enrollmentUntil`; `null` si la cuenta no existe. */
  resetMfa(id: string, enrollmentUntil: Date): Promise<CpAccountRecord | null>;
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
  /**
   * Guarda el secreto pendiente del alta solo si el reto aún no tenía uno, y devuelve el que quedó guardado (el propio o
   * el de una petición anterior): reenviar el inicio del alta devuelve siempre el mismo secreto. `null` si el reto no existe.
   */
  setPendingSecret(id: string, pendingTotpEnc: string): Promise<string | null>;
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

/** Hash de contraseñas (lo implementa el módulo de acceso vía `compose.ts`). */
export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(hash: string, password: string): Promise<boolean>;
  /** Verifica contra un hash falso para que el tiempo no revele si el correo existe. */
  verifyAgainstDummy(password: string): Promise<void>;
}

/** Token opaco con su hash (lo implementa el módulo de acceso vía `compose.ts`). */
export interface RefreshTokenFactory {
  create(): { token: string; tokenHash: string };
  hash(token: string): string;
}

/** Catálogo de planes tal como lo ve el Control Plane (forma del contrato `cpPlansList`). */
export type CpPlanCatalogView = JsonResponse<'cpPlansList', 200>;
export type CpPlanView = CpPlanCatalogView['items'][number];
export type CpPlanId = CpPlanView['id'];

export interface CpPlanChange {
  costCopMonth: number;
  limits: CpPlanView['limits'];
  features: CpPlanView['features'];
  commercial?: CpPlanCatalogView['commercial'];
}

/**
 * Puerta al catálogo de planes (lo implementa el módulo `plans` vía `compose`; este módulo no importa sus internos).
 * `update` valida (422), compara la versión (409) y guarda; `undo` restaura lo anterior si el Audit Log no se pudo escribir.
 */
export interface CpPlanCatalogPort {
  view(): Promise<CpPlanCatalogView>;
  update(
    planId: CpPlanId,
    change: CpPlanChange,
    expectedVersion: number,
    actor: { role: string },
  ): Promise<{ view: CpPlanCatalogView; summary: string; undo: () => Promise<void> }>;
}

/**
 * Personas de los negocios vistas desde el plano de control. El correo sale enmascarado (lo hace el caso de uso); el
 * puerto nunca devuelve contraseñas, tokens ni identidades de proveedores.
 */
export interface CpUserStore {
  list(query: UserListQuery): Promise<{ items: CpUserRecord[]; total: number }>;
  /** `tenantIds` limita las pertenencias que se devuelven (cuenta con alcance por negocios); `null` = todas. */
  get(id: string, tenantIds: readonly string[] | null): Promise<CpUserRecord | null>;
  /** Rol vigente de la persona en el negocio, o `null` si no pertenece o está deshabilitada. */
  membershipRole(userId: string, tenantId: string): Promise<TenantRole | null>;
  countOwners(tenantId: string): Promise<number>;
  /** `false` si la pertenencia no existe o está deshabilitada. */
  setRole(userId: string, tenantId: string, role: TenantRole): Promise<boolean>;
  /** Cierra todas las sesiones de la persona (marca los refresh como revocados; no borra nada). */
  revokeSessions(userId: string, now: Date): Promise<void>;
  /** Marca la solicitud de restablecimiento; `false` si la persona no existe. */
  markAccessReset(userId: string, now: Date): Promise<boolean>;
}

/** Banderas guardadas. Una bandera sin registro vale lo que dice el catálogo (versión 0). */
export interface CpFlagStore {
  list(): Promise<FlagRecord[]>;
  get(key: string): Promise<FlagRecord | null>;
  /**
   * Guarda el cambio solo si la versión vigente es `expectedVersion` (0 = aún sin registro); atómico.
   * `conflict` si otra persona cambió la bandera antes.
   */
  save(key: string, expectedVersion: number, next: { enabled: boolean; overrides: FlagOverride[] }, at: Date): Promise<'ok' | 'conflict'>;
  /** Deshace un guardado cuando el Audit Log no pudo escribirse: vuelve al registro anterior (`null` = sin registro). */
  restore(key: string, afterVersion: number, previous: FlagRecord | null): Promise<void>;
}

/** Escenarios del sandbox por cuenta del Control Plane. */
export interface CpSandboxStore {
  get(accountId: string): Promise<SandboxScenarios | null>;
  set(accountId: string, scenarios: SandboxScenarios, at: Date): Promise<void>;
}

/**
 * Diseño de la plataforma: borrador por cuenta, versiones inmutables y puntero a la activa (`null` = valores por defecto).
 * `saveDraft` compara la versión (0 = aún sin borrador) y es atómico; `conflict` si otra escritura llegó antes.
 */
export interface CpDesignStore {
  getDraft(accountId: string): Promise<DesignDraftRecord | null>;
  saveDraft(accountId: string, expectedVersion: number, tokens: DesignTokens, baseVersionId: string | null, at: Date): Promise<'ok' | 'conflict'>;
  activeVersionId(): Promise<string | null>;
  setActive(versionId: string | null): Promise<void>;
  getVersion(id: string): Promise<DesignVersionRecord | null>;
  /** De la más reciente a la más antigua (sin la versión por defecto). */
  listVersions(): Promise<DesignVersionRecord[]>;
  countVersions(): Promise<number>;
  insertVersion(version: DesignVersionRecord): Promise<void>;
  deleteVersion(id: string): Promise<void>;
}
