import type { components } from '@salepilot/contract';

type Entry = components['schemas']['CpAuditEntry'];
type NewEntry = Pick<Entry, 'actor' | 'action' | 'resource' | 'summary'> & { reason?: string | null };

/**
 * Registro simulado (solo desarrollo y pruebas): determinista, en memoria y de solo añadir. Las escrituras de los otros
 * mocks (flags, usuarios) añaden aquí su registro, así la auditoría cuenta lo mismo que hicieron las pantallas.
 */
const COUNT = 120;
const BASE_TIME = Date.parse('2026-11-01T15:00:00Z');
const HOUR_MS = 3_600_000;
const GENESIS = '0'.repeat(64);

const ROTATION: ReadonlyArray<Pick<Entry, 'action' | 'summary'> & { type: string; reason: string | null }> = [
  { action: 'tenant.suspend', type: 'tenant', summary: 'Negocio suspendido; sesiones cerradas; pedidos abiertos: 2.', reason: 'Pagos en disputa con la pasarela' },
  { action: 'tenant.activate', type: 'tenant', summary: 'Negocio reactivado; el acceso del panel y de la tienda vuelve.', reason: 'Disputa resuelta con la pasarela' },
  { action: 'plans.update', type: 'plan', summary: 'plan_pro: seats 10 → 12', reason: 'Ajuste de cupos tras medir el consumo real' },
  { action: 'flags.set', type: 'flag', summary: 'Valor global inactiva → activa; excepciones: 0 → 1.', reason: 'Despliegue gradual de la función' },
  { action: 'user.role_change', type: 'user', summary: 'Rol en el negocio agent → admin.', reason: 'Solicitud del propietario por correo' },
  { action: 'user.reset_access', type: 'user', summary: 'Sesiones cerradas y restablecimiento de acceso solicitado.', reason: 'La persona perdió el acceso a su correo' },
];
const ROLES = ['SUPER_ADMIN', 'OPS_ADMIN', 'SUPPORT_ADMIN'] as const;

const seed = (): Entry[] => {
  const entries: Entry[] = [];
  let prev = GENESIS;
  for (let index = 0; index < COUNT; index += 1) {
    const row = ROTATION[index % ROTATION.length];
    const role = ROLES[index % ROLES.length];
    if (!row || !role) continue;
    const hash = `mockhash${String(index + 1).padStart(56, '0')}`;
    entries.push({
      id: `aud_mock_${index + 1}`,
      at: new Date(BASE_TIME - (COUNT - index) * HOUR_MS).toISOString(),
      actor: { accountId: `cpa_${role.split('_')[0]?.toLowerCase() ?? 'x'}`, role },
      action: row.action,
      resource: { type: row.type, id: `${row.type}_${(index % 7) + 1}`, tenantId: row.type === 'tenant' || row.type === 'user' ? `ten_${(index % 7) + 1}` : null },
      origin: { ip: '10.0.0.1', userAgent: 'mock' },
      impersonationId: null,
      reason: row.reason,
      summary: row.summary,
      prevHash: prev,
      hash,
    });
    prev = hash;
  }
  return entries;
};

/** Del más antiguo al más reciente; la lista se invierte al leer. */
let entries: Entry[] = seed();

export const resetAuditMock = (): void => {
  entries = seed();
};

export const addAuditEntry = (input: NewEntry): void => {
  const last = entries[entries.length - 1];
  const seq = entries.length + 1;
  entries = [
    ...entries,
    {
      id: `aud_mock_${seq}`,
      at: new Date().toISOString(),
      actor: input.actor,
      action: input.action,
      resource: input.resource,
      origin: { ip: '10.0.0.1', userAgent: 'mock' },
      impersonationId: null,
      reason: input.reason ?? null,
      summary: input.summary,
      prevHash: last?.hash ?? GENESIS,
      hash: `mockhash${String(seq).padStart(56, '0')}`,
    },
  ];
};

export interface AuditQuery {
  actorId: string | null;
  action: string | null;
  resourceType: string | null;
  tenantId: string | null;
  from: number | null;
  to: number | null;
  /** Posición (1 = la más antigua) por debajo de la cual se lee; `null` = desde la más reciente. */
  beforeSeq: number | null;
  limit: number;
}

/** Del más reciente al más antiguo, con `nextCursor` si hay más (como el servidor: el cursor es la posición del último). */
export const queryAudit = (query: AuditQuery): { items: Entry[]; nextCursor: string | null } => {
  const matching = entries
    .map((entry, index) => ({ entry, seq: index + 1 }))
    .filter(({ entry, seq }) => {
      const at = Date.parse(entry.at);
      return (
        (query.beforeSeq === null || seq < query.beforeSeq) &&
        (query.actorId === null || entry.actor.accountId === query.actorId) &&
        (query.action === null || entry.action === query.action) &&
        (query.resourceType === null || entry.resource.type === query.resourceType) &&
        (query.tenantId === null || entry.resource.tenantId === query.tenantId) &&
        (query.from === null || at >= query.from) &&
        (query.to === null || at <= query.to)
      );
    })
    .reverse();
  const page = matching.slice(0, query.limit);
  const last = page[page.length - 1];
  return { items: page.map((row) => row.entry), nextCursor: matching.length > query.limit && last ? String(last.seq) : null };
};
