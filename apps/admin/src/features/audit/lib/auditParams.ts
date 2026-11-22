import { z } from 'zod';
import { BOGOTA_OFFSET, FIELD_MAX_LENGTH, PARAM } from './audit.constants';

export interface AuditParams {
  action: string;
  resourceType: string;
  tenantId: string;
  actorId: string;
  /** Día `AAAA-MM-DD` (hora de Bogotá) o vacío. */
  from: string;
  to: string;
}

const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const daySchema = z.string().regex(dayPattern).refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)));
const textSchema = z.string().trim().max(FIELD_MAX_LENGTH);

export const EMPTY_AUDIT_PARAMS: AuditParams = { action: '', resourceType: '', tenantId: '', actorId: '', from: '', to: '' };

const text = (search: URLSearchParams, key: string): string => {
  const parsed = textSchema.safeParse(search.get(key) ?? '');
  return parsed.success ? parsed.data : '';
};
const day = (search: URLSearchParams, key: string): string => {
  const parsed = daySchema.safeParse(search.get(key) ?? '');
  return parsed.success ? parsed.data : '';
};

/** Lee y valida la URL: todo valor inválido vuelve a vacío, la pantalla no se rompe por un enlace manipulado. */
export const parseAuditParams = (search: URLSearchParams): AuditParams => ({
  action: text(search, PARAM.action),
  resourceType: text(search, PARAM.resourceType),
  tenantId: text(search, PARAM.tenantId),
  actorId: text(search, PARAM.actorId),
  from: day(search, PARAM.from),
  to: day(search, PARAM.to),
});

const KNOWN: readonly string[] = Object.values(PARAM);

export const hasAuditParams = (search: URLSearchParams): boolean => KNOWN.some((key) => search.has(key));

/** Parámetros → URL, sin los vacíos y conservando los ajenos al listado (p. ej. `mock`). */
export const toAuditSearch = (params: AuditParams, base: URLSearchParams = new URLSearchParams()): URLSearchParams => {
  const search = new URLSearchParams(base);
  for (const key of KNOWN) search.delete(key);
  const entries: ReadonlyArray<readonly [string, string]> = [
    [PARAM.action, params.action],
    [PARAM.resourceType, params.resourceType],
    [PARAM.tenantId, params.tenantId],
    [PARAM.actorId, params.actorId],
    [PARAM.from, params.from],
    [PARAM.to, params.to],
  ];
  for (const [name, value] of entries) if (value !== '') search.set(name, value);
  return search;
};

/** `true` si ambas fechas existen y la inicial es posterior a la final. */
export const isRangeInverted = (params: Pick<AuditParams, 'from' | 'to'>): boolean => params.from !== '' && params.to !== '' && params.from > params.to;

/** Rango en instantes con zona, para el contrato (`date-time`). */
export const toApiRange = (params: Pick<AuditParams, 'from' | 'to'>): { from?: string; to?: string } => ({
  ...(params.from === '' ? {} : { from: `${params.from}T00:00:00.000${BOGOTA_OFFSET}` }),
  ...(params.to === '' ? {} : { to: `${params.to}T23:59:59.999${BOGOTA_OFFSET}` }),
});
