import { http, HttpResponse } from 'msw';
import type { components } from '@salepilot/contract';
import { addAuditEntry } from './auditDb';
import { createReplayStore, fail, guard, idempotencyProblem, isRecord, reasonProblems, validationFailed } from './mockKit';
import { hasScenario } from './scenarios';

type Tokens = components['schemas']['CpDesignTokens'];
type Draft = components['schemas']['CpDesignDraft'];
type Version = components['schemas']['CpDesignVersion'];

const CONTRAST_MIN = 4.5;
const NOTE_MIN = 3;
const NOTE_MAX = 300;
const DEFAULT_ID = 'default';
const HEX = /^#[0-9a-fA-F]{6}$/;
const PALETTE = ['primary', 'accent', 'success', 'warning', 'danger'] as const;

const DEFAULT_TOKENS: Tokens = {
  palette: { primary: '#4f46e5', accent: '#0e7490', success: '#15803d', warning: '#b45309', danger: '#b91c1c' },
  fontPair: 'system',
  spacing: 'comfortable',
  radius: 'md',
  shadow: 'soft',
  density: 'comfortable',
  components: {},
};

const defaultVersion = (activeId: string | null): Version => ({
  id: DEFAULT_ID,
  tokens: DEFAULT_TOKENS,
  note: 'Valores por defecto de la plataforma.',
  publishedAt: '2026-01-01T00:00:00.000Z',
  publishedBy: null,
  active: activeId === null,
  isDefault: true,
});

type Stored = Omit<Version, 'active' | 'isDefault'>;

const seed = (): Stored[] => [
  {
    id: 'dsv_mock_1',
    tokens: { ...DEFAULT_TOKENS, palette: { ...DEFAULT_TOKENS.palette, primary: '#0f766e' }, radius: 'lg' },
    note: 'Primera paleta verde azulada',
    publishedAt: '2026-10-20T14:00:00.000Z',
    publishedBy: 'cpa_super',
  },
];

let published: Stored[] = seed();
let activeId: string | null = 'dsv_mock_1';
let drafts = new Map<string, Draft>();
let counter = 1;
const publishReplays = createReplayStore<Version>();
const rollbackReplays = createReplayStore<Version>();

/** Vuelve a los valores de fábrica (pruebas). */
export const resetDesignMock = (): void => {
  published = seed();
  activeId = 'dsv_mock_1';
  drafts = new Map();
  counter = 1;
  publishReplays.clear();
  rollbackReplays.clear();
};

const view = (version: Stored): Version => ({ ...version, active: version.id === activeId, isDefault: false });

const luminance = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16);
  const channel = (value: number): number => {
    const s = value / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
};
const contrastOnWhite = (hex: string): number => 1.05 / (luminance(hex) + 0.05);

/** Mismas reglas que el servidor: esquema cerrado y contraste AA de cada color sobre blanco. */
const tokenProblems = (body: unknown): { field: string; error: string }[] => {
  if (!isRecord(body) || !isRecord(body['palette'])) return [{ field: 'palette', error: 'Falta la paleta.' }];
  const problems: { field: string; error: string }[] = [];
  for (const key of PALETTE) {
    const value = body['palette'][key];
    if (typeof value !== 'string' || !HEX.test(value)) problems.push({ field: `palette.${key}`, error: 'Usa un color con el formato #rrggbb.' });
    else if (contrastOnWhite(value.toLowerCase()) < CONTRAST_MIN) problems.push({ field: `palette.${key}`, error: `El contraste sobre blanco es menor que ${CONTRAST_MIN}:1.` });
  }
  return problems;
};

const isTokens = (value: unknown): value is Tokens =>
  isRecord(value) && isRecord(value['palette']) && ['fontPair', 'spacing', 'radius', 'shadow', 'density'].every((key) => typeof value[key] === 'string') && isRecord(value['components']);

const parseIfMatch =(request: Request): number | null => {
  const header = request.headers.get('if-match');
  if (header === null) return null;
  const value = Number(header.replace(/^W\//, '').replaceAll('"', ''));
  return Number.isInteger(value) ? value : null;
};

const currentActive = (): Version => {
  const stored = published.find((version) => version.id === activeId);
  return stored ? view(stored) : defaultVersion(null);
};

/** Mocks de `/cp/design/*` (solo desarrollo y pruebas): mismas validaciones, versión (If-Match) e idempotencia que el servidor. */
export const designHandlers = [
  http.get('*/api/v1/cp/design/active', async ({ request }) => {
    const guarded = await guard(request, 'design:read');
    if (guarded instanceof Response) return guarded;
    return HttpResponse.json(currentActive());
  }),

  http.get('*/api/v1/cp/design/versions', async ({ request }) => {
    const guarded = await guard(request, 'design:read');
    if (guarded instanceof Response) return guarded;
    const items = hasScenario('empty') ? [defaultVersion(null)] : [...[...published].reverse().map(view), defaultVersion(activeId)];
    return HttpResponse.json({ items });
  }),

  http.get('*/api/v1/cp/design/draft', async ({ request }) => {
    const guarded = await guard(request, 'design:read');
    if (guarded instanceof Response) return guarded;
    const draft = hasScenario('empty') ? undefined : drafts.get(guarded.id);
    return draft ? HttpResponse.json(draft) : fail(404, 'not_found', 'No encontramos lo que buscas.');
  }),

  http.put('*/api/v1/cp/design/draft', async ({ request }) => {
    const guarded = await guard(request, 'design:edit_draft');
    if (guarded instanceof Response) return guarded;
    const expected = parseIfMatch(request);
    if (expected === null) return fail(428, 'precondition_required', 'Falta la versión que estás editando.');
    const body: unknown = await request.json().catch(() => null);
    const problems = tokenProblems(body);
    if (problems.length > 0 || !isTokens(body)) return validationFailed(problems.length > 0 ? problems : [{ field: 'tokens', error: 'Faltan campos del diseño.' }]);
    const before = drafts.get(guarded.id);
    if (hasScenario('conflict') && before) {
      drafts.set(guarded.id, { ...before, version: before.version + 1 });
      return fail(409, 'version_conflict', 'El borrador cambió mientras lo editabas.');
    }
    if ((before?.version ?? 0) !== expected) return fail(409, 'version_conflict', 'El borrador cambió mientras lo editabas.');
    const lower = (value: string): string => value.toLowerCase();
    const { palette } = body;
    const tokens: Tokens = { ...body, palette: { primary: lower(palette.primary), accent: lower(palette.accent), success: lower(palette.success), warning: lower(palette.warning), danger: lower(palette.danger) } };
    const saved: Draft = { tokens, version: expected + 1, updatedAt: new Date().toISOString(), baseVersionId: activeId };
    drafts.set(guarded.id, saved);
    return HttpResponse.json(saved);
  }),

  http.post('*/api/v1/cp/design/publish', async ({ request }) => {
    const guarded = await guard(request, 'design:publish');
    if (guarded instanceof Response) return guarded;
    const problem = idempotencyProblem(request);
    if (problem) return problem;
    const expected = parseIfMatch(request);
    if (expected === null) return fail(428, 'precondition_required', 'Falta la versión que estás editando.');
    const raw: unknown = await request.json().catch(() => null);
    const note = isRecord(raw) && typeof raw['note'] === 'string' ? raw['note'].trim() : '';
    if (note.length < NOTE_MIN || note.length > NOTE_MAX) return validationFailed([{ field: 'note', error: `La nota debe tener entre ${NOTE_MIN} y ${NOTE_MAX} caracteres.` }]);
    const storeKey = `${guarded.id}:${request.headers.get('idempotency-key') ?? ''}`;
    const fingerprint = JSON.stringify([expected, note]);
    const replay = publishReplays.replay(storeKey, fingerprint);
    if (replay) return replay;
    const draft = drafts.get(guarded.id);
    if (!draft) return fail(404, 'not_found', 'No encontramos lo que buscas.');
    if (hasScenario('conflict') || draft.version !== expected) return fail(409, 'version_conflict', 'El borrador cambió antes de publicarlo.');
    counter += 1;
    const created: Stored = { id: `dsv_mock_${counter}`, tokens: draft.tokens, note, publishedAt: new Date().toISOString(), publishedBy: guarded.id };
    const before = activeId;
    published = [...published, created];
    activeId = created.id;
    drafts.set(guarded.id, { ...draft, version: draft.version + 1, baseVersionId: created.id, updatedAt: new Date().toISOString() });
    addAuditEntry({
      actor: { accountId: guarded.id, role: guarded.role },
      action: 'design.publish',
      resource: { type: 'design', id: created.id, tenantId: null },
      reason: note,
      summary: `Versión de diseño publicada y activa (antes: ${before ?? DEFAULT_ID}).`,
    });
    const result = view(created);
    publishReplays.remember(storeKey, fingerprint, result);
    return HttpResponse.json(result, { status: 201 });
  }),

  http.post('*/api/v1/cp/design/rollback', async ({ request }) => {
    const guarded = await guard(request, 'design:publish');
    if (guarded instanceof Response) return guarded;
    const problem = idempotencyProblem(request);
    if (problem) return problem;
    const raw: unknown = await request.json().catch(() => null);
    const body = isRecord(raw) ? raw : {};
    const versionId = typeof body['versionId'] === 'string' ? body['versionId'] : '';
    const problems = reasonProblems(body);
    if (problems.length > 0 || versionId === '') return validationFailed(problems.length > 0 ? problems : [{ field: 'versionId', error: 'Elige una versión.' }]);
    const storeKey = `${guarded.id}:${request.headers.get('idempotency-key') ?? ''}`;
    const fingerprint = JSON.stringify(body);
    const replay = rollbackReplays.replay(storeKey, fingerprint);
    if (replay) return replay;
    const target = versionId === DEFAULT_ID ? null : published.find((version) => version.id === versionId);
    if (target === undefined) return fail(404, 'not_found', 'No encontramos lo que buscas.');
    if (hasScenario('conflict') || (activeId ?? DEFAULT_ID) === versionId) return fail(409, 'version_conflict', 'El historial cambió.');
    const before = activeId;
    activeId = target === null ? null : target.id;
    addAuditEntry({
      actor: { accountId: guarded.id, role: guarded.role },
      action: 'design.rollback',
      resource: { type: 'design', id: versionId, tenantId: null },
      reason: String(body['reason']).trim(),
      summary: `Versión de diseño reactivada (antes: ${before ?? DEFAULT_ID}).`,
    });
    const result = target === null ? defaultVersion(null) : view(target);
    rollbackReplays.remember(storeKey, fingerprint, result);
    return HttpResponse.json(result);
  }),
];
