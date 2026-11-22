import { http, HttpResponse } from 'msw';
import { queryAudit } from './auditDb';
import { guard, validationFailed } from './mockKit';
import { hasScenario } from './scenarios';

const LIMIT_MAX = 100;
const LIMIT_DEFAULT = 50;

const textParam = (url: URL, name: string): string | null => {
  const value = url.searchParams.get(name);
  return value === null || value === '' ? null : value;
};
const dateParam = (url: URL, name: string): number | null | undefined => {
  const value = textParam(url, name);
  if (value === null) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
};

/** Mock de `/cp/audit` (solo lectura): filtros y paginación por cursor como el servidor. */
export const auditHandlers = [
  http.get('*/api/v1/cp/audit', async ({ request }) => {
    const guarded = await guard(request, 'audit:read');
    if (guarded instanceof Response) return guarded;
    if (hasScenario('empty')) return HttpResponse.json({ items: [], nextCursor: null });
    const url = new URL(request.url);
    const from = dateParam(url, 'from');
    const to = dateParam(url, 'to');
    const limit = Number(url.searchParams.get('limit') ?? LIMIT_DEFAULT);
    const cursor = textParam(url, 'cursor');
    const problems = [
      ...(from === undefined ? [{ field: 'from', error: 'Fecha inválida.' }] : []),
      ...(to === undefined ? [{ field: 'to', error: 'Fecha inválida.' }] : []),
      ...(!Number.isInteger(limit) || limit < 1 || limit > LIMIT_MAX ? [{ field: 'limit', error: `Debe estar entre 1 y ${LIMIT_MAX}.` }] : []),
      ...(cursor !== null && !/^\d{1,12}$/.test(cursor) ? [{ field: 'cursor', error: 'Cursor inválido.' }] : []),
    ];
    if (problems.length > 0 || from === undefined || to === undefined) return validationFailed(problems);
    return HttpResponse.json(
      queryAudit({
        actorId: textParam(url, 'actorId'),
        action: textParam(url, 'action'),
        resourceType: textParam(url, 'resourceType'),
        tenantId: textParam(url, 'tenantId'),
        from,
        to,
        beforeSeq: cursor === null ? null : Number(cursor),
        limit,
      }),
    );
  }),
];
