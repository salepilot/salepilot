import type { CpAccessClaims, CpPermission, CpRole } from '@salepilot/auth-rbac';
import type { CpHealth, DailyCount, MetricsFilter, TimeWindow } from '../domain/metrics.js';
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
