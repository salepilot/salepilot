import { createHash } from 'node:crypto';
import { newId } from '../../../shared/ids.js';
import type { Clock } from '../../auth/application/ports.js';
import type { AuditEntry, AuditInput } from '../domain/types.js';
import type { AuditStore } from './ports.js';

/** Hash previo del primer registro de la cadena. */
export const GENESIS_HASH = '0'.repeat(64);
const MAX_APPEND_ATTEMPTS = 8;

export interface AuditDeps {
  audit: AuditStore;
  clock: Clock;
}

/** Forma canónica (orden fijo de campos) de lo que firma el hash; cambiar su orden invalida la cadena existente. */
const canonical = (entry: Omit<AuditEntry, 'hash'>): string =>
  JSON.stringify([
    entry.id,
    entry.seq,
    entry.at.toISOString(),
    entry.actor.accountId,
    entry.actor.role,
    entry.action,
    entry.resource.type,
    entry.resource.id,
    entry.resource.tenantId,
    entry.origin.ip,
    entry.origin.userAgent,
    entry.impersonationId,
    entry.reason,
    entry.summary,
    entry.prevHash,
  ]);

export const hashEntry = (entry: Omit<AuditEntry, 'hash'>): string => createHash('sha256').update(canonical(entry)).digest('hex');

/**
 * Añade un registro a la cadena: cada uno lleva el hash del anterior, así alterar o quitar uno rompe los siguientes.
 * Dos escrituras simultáneas compiten por la misma posición (`seq` único); la que pierde reintenta sobre la nueva cola.
 * Una mutación crítica debe llamar a esto antes de responder: si no puede auditarse, la operación falla.
 */
export const recordAudit = async (deps: AuditDeps, input: AuditInput): Promise<AuditEntry> => {
  for (let attempt = 0; attempt < MAX_APPEND_ATTEMPTS; attempt += 1) {
    const last = await deps.audit.last();
    const base: Omit<AuditEntry, 'hash'> = {
      ...input,
      id: newId('aud'),
      seq: (last?.seq ?? 0) + 1,
      at: deps.clock.now(),
      prevHash: last?.hash ?? GENESIS_HASH,
    };
    const entry: AuditEntry = { ...base, hash: hashEntry(base) };
    if (await deps.audit.insert(entry)) {
      return entry;
    }
  }
  throw new Error('No se pudo escribir en el Audit Log.');
};

/** Revisa una secuencia contigua de registros (del más antiguo al más reciente); devuelve el `seq` donde se rompe, o `null`. */
export const findChainBreak = (entries: readonly AuditEntry[], expectedPrevHash: string | null = null): number | null => {
  let prev = expectedPrevHash;
  for (const entry of entries) {
    const { hash, ...rest } = entry;
    if ((prev !== null && entry.prevHash !== prev) || hashEntry(rest) !== hash) {
      return entry.seq;
    }
    prev = hash;
  }
  return null;
};
