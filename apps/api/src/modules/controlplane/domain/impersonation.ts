import type { CpRole, ImpersonationMode } from '@salepilot/auth-rbac';

/** Suplantación guardada en el servidor. Es la fuente de verdad: el token solo lleva su id. */
export interface ImpersonationRecord {
  id: string;
  actor: { accountId: string; role: CpRole };
  userId: string;
  tenantId: string;
  reason: string;
  mode: ImpersonationMode;
  startedAt: Date;
  expiresAt: Date;
  /** Cuándo terminó (a mano, por un nuevo inicio, por una baja o por un cambio de rol); `null` mientras siga abierta. */
  endedAt: Date | null;
}

/** Una suplantación está vigente si no terminó y no venció. El reloj es el del servidor. */
export const isImpersonationLive = (record: ImpersonationRecord, now: Date): boolean =>
  record.endedAt === null && record.expiresAt.getTime() > now.getTime();
