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

/** PROPUESTA (ajustable): el código de traspaso vive 60 s, es de un solo uso y se pide a lo sumo 10 veces por minuto por cuenta. */
export const HANDOFF_POLICY = {
  codeTtlSeconds: 60,
  byAccount: { scope: 'cp-handoff-account', limit: 10, windowSeconds: 60 },
  exchangeByIp: { scope: 'imp-exchange-ip', limit: 20, windowSeconds: 900 },
} as const;

/** Una suplantación está vigente si no terminó y no venció. El reloj es el del servidor. */
export const isImpersonationLive = (record: ImpersonationRecord, now: Date): boolean =>
  record.endedAt === null && record.expiresAt.getTime() > now.getTime();
