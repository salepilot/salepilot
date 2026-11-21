import type { CpPermission, CpRole, Scope } from '@salepilot/auth-rbac';

/** Cuenta del Control Plane. Es otra identidad que las personas de un negocio: no comparte tabla ni sesión con ellas. */
export interface CpAccountRecord {
  id: string;
  email: string;
  fullName: string;
  role: CpRole;
  extraPermissions: CpPermission[];
  scopes: Scope[];
  passwordHash: string;
  /** Secreto TOTP cifrado por campo; `null` mientras no haya enrolado el segundo factor (no puede entrar). */
  totpSecretEnc: string | null;
  /** Último paso TOTP aceptado: un código ya usado no se acepta otra vez (anti-repetición). */
  lastTotpStep: number;
  disabled: boolean;
  createdAt: Date;
}

export interface CpSessionRecord {
  id: string;
  accountId: string;
  /** Todos los refresh de una sesión comparten familia; reutilizar uno ya usado la revoca entera. */
  familyId: string;
  tokenHash: string;
  /** Vencimiento absoluto de la familia: rotar no lo alarga. */
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface MfaChallengeRecord {
  id: string;
  tokenHash: string;
  accountId: string;
  expiresAt: Date;
  attempts: number;
  usedAt: Date | null;
}

export interface AuditEntry {
  id: string;
  /** Posición en la cadena (1, 2, 3…): índice único, así dos escrituras a la vez no ocupan la misma. */
  seq: number;
  at: Date;
  actor: { accountId: string; role: CpRole };
  action: string;
  resource: { type: string; id: string; tenantId: string | null };
  origin: { ip: string; userAgent: string };
  impersonationId: string | null;
  reason: string | null;
  /** Sin datos personales ni secretos. */
  summary: string;
  prevHash: string;
  hash: string;
}

export type AuditInput = Omit<AuditEntry, 'id' | 'seq' | 'at' | 'prevHash' | 'hash'>;

/** Quién hace la petición al Control Plane, ya verificado por el guard. Sale del token y de la base, nunca del cuerpo. */
export interface CpRequestContext {
  account: CpAccountRecord;
  principal: { accountId: string; role: CpRole; extraPermissions: CpPermission[]; scopes: Scope[] };
}
