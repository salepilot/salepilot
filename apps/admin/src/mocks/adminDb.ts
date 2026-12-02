import type { components } from '@salepilot/contract';
import { permissionsOf, type CpPermission, type CpRole } from '@salepilot/auth-rbac';
import { MOCK_ACCOUNTS } from './accounts';
import { allTenants } from './tenantsDb';

export type MockUser = components['schemas']['CpUser'];
export type MockFlag = components['schemas']['CpFlag'];
export type MockScenarios = components['schemas']['CpSandboxScenarios'];
export type MockTokens = components['schemas']['CpDesignTokens'];
export type MockVersion = components['schemas']['CpDesignVersion'];
export type MockDraft = components['schemas']['CpDesignDraft'];
export type MockImpersonation = components['schemas']['CpImpersonation'];
export type MockAudit = components['schemas']['CpAuditEntry'];
type CpAccount = components['schemas']['CpAccount'];
export type MockBilling = components['schemas']['CpTenantBilling'];
export type MockPricing = components['schemas']['CpPricing'];
export type MockPromotion = components['schemas']['CpPromotion'];
export type MockBanner = components['schemas']['CpBanner'];

/**
 * Base simulada de administración (solo desarrollo y pruebas). Determinista y en memoria: nada se guarda en el navegador y
 * recargar la página la restablece. Refleja las reglas del servidor: catálogo cerrado de banderas, versión por borrador,
 * suplantación de una por cuenta y Audit Log de solo adición.
 */
const DAY_MS = 86_400_000;
const BASE_TIME = Date.parse('2026-11-20T15:00:00Z');

const hash = (text: string): number => {
  let value = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    value ^= text.charCodeAt(index);
    value = Math.imul(value, 16777619);
  }
  return value >>> 0;
};

const FIRST = ['Camila', 'Andrés', 'Valentina', 'Santiago', 'Mariana', 'Juan', 'Laura', 'Felipe', 'Daniela', 'Sebastián', 'Paula', 'Mateo'];
const LAST = ['Rojas', 'Gómez', 'Pérez', 'Torres', 'Díaz', 'Herrera', 'Castaño', 'Ramírez', 'Ortiz', 'Mejía', 'Salazar', 'Vargas'];
const TENANT_ROLES = ['owner', 'admin', 'agent', 'viewer'] as const;
const USER_COUNT = 60;

/** Un nombre largo a propósito para comprobar el ajuste de texto a 360 px. */
const LONG_NAME = 'María Fernanda de los Ángeles Rodríguez-Hernández de la Torre y Santamaría';

const seedUsers = (): MockUser[] => {
  const tenants = allTenants();
  return Array.from({ length: USER_COUNT }, (_, index): MockUser => {
    const noise = hash(`user-${index}`);
    const first = FIRST[noise % FIRST.length] ?? 'Persona';
    const last = LAST[(noise >> 4) % LAST.length] ?? 'Prueba';
    const home = tenants[index % tenants.length];
    const second = noise % 5 === 0 ? tenants[(index + 7) % tenants.length] : undefined;
    const memberships: MockUser['memberships'] = [home, second].flatMap((tenant, position) =>
      tenant ? [{ tenantId: tenant.id, tenantName: tenant.name, role: position === 0 && index % 6 === 0 ? 'owner' : (TENANT_ROLES[(noise + position) % TENANT_ROLES.length] ?? 'agent') }] : [],
    );
    return {
      id: `usr_${2000 + index}`,
      emailMasked: `${first.charAt(0).toLowerCase()}***@${['ejemplo.co', 'correo.com.co', 'mail.co'][noise % 3] ?? 'ejemplo.co'}`,
      fullName: index === 3 ? LONG_NAME : `${first} ${last}`,
      status: index % 11 === 7 ? 'suspended' : 'active',
      memberships: index % 11 === 7 ? [] : memberships,
      lastActiveAt: index % 13 === 4 ? null : new Date(BASE_TIME - (noise % 40) * DAY_MS).toISOString(),
    };
  });
};

let users = seedUsers();

export const allUsers = (): readonly MockUser[] => users;
export const findUser = (id: string): MockUser | undefined => users.find((user) => user.id === id);

/** Estado como lo calcula el servidor: sin pertenencias = `invited`; todas deshabilitadas = `suspended`; si no, `active`. */
export const statusOfUser = (user: MockUser): MockUser['status'] => (user.memberships.length === 0 ? 'invited' : user.status === 'suspended' ? 'suspended' : 'active');

export const setUserRole = (userId: string, tenantId: string, role: MockUser['memberships'][number]['role']): MockUser | null => {
  const user = findUser(userId);
  const membership = user?.memberships.find((item) => item.tenantId === tenantId);
  if (!user || !membership) return null;
  membership.role = role;
  return user;
};

export const countOwners = (tenantId: string): number => users.filter((user) => user.memberships.some((item) => item.tenantId === tenantId && item.role === 'owner')).length;

/* ───────────── Banderas ───────────── */

export const FLAG_CATALOG = [
  { key: 'store.templates.showcase', description: 'Plantilla «Vitrina» de la tienda pública.', enabled: true },
  { key: 'store.templates.services', description: 'Plantilla «Servicios» de la tienda pública.', enabled: true },
  { key: 'assistant.live', description: 'Asesor de la tienda con respuestas en vivo.', enabled: true },
  { key: 'bot.simulator.ai', description: 'Simulador del bot con inteligencia artificial.', enabled: true },
  { key: 'bookings.online_payment', description: 'Cobro en línea y depósito de las reservas (aún no disponible).', enabled: false },
] as const;
export const FLAG_SEGMENTS: readonly string[] = ['beta', 'internal', 'enterprise'];

let flags: MockFlag[] = FLAG_CATALOG.map((flag) => ({ key: flag.key, description: flag.description, enabled: flag.enabled, overrides: [], version: 1 }));
export const allFlags = (): readonly MockFlag[] => flags;
export const findFlag = (key: string): MockFlag | undefined => flags.find((flag) => flag.key === key);
export const replaceFlag = (next: MockFlag): void => {
  flags = flags.map((flag) => (flag.key === next.key ? next : flag));
};

/* ───────────── Escenarios ───────────── */

const DEFAULT_SCENARIOS: MockScenarios = { emptyState: false, forceError: false, forcedStatus: null, latencyMs: 0, quotaExceeded: false, flagOverrides: {} };
const scenarios = new Map<string, MockScenarios>();
export const scenariosOf = (accountId: string): MockScenarios => scenarios.get(accountId) ?? DEFAULT_SCENARIOS;
export const setScenariosOf = (accountId: string, next: MockScenarios): void => {
  scenarios.set(accountId, next);
};

/* ───────────── Diseño ───────────── */

export const DEFAULT_TOKENS: MockTokens = {
  palette: { primary: '#4f46e5', accent: '#0e7490', success: '#047857', warning: '#f59e0b', danger: '#b91c1c' },
  fontPair: 'system',
  spacing: 'comfortable',
  radius: 'md',
  shadow: 'soft',
  density: 'comfortable',
  components: {},
};

let versions: MockVersion[] = [];
let activeId: string | null = null;
const drafts = new Map<string, MockDraft>();

export const defaultVersion = (): MockVersion => ({
  id: 'default',
  tokens: DEFAULT_TOKENS,
  note: 'Valores por defecto de la plataforma.',
  publishedAt: '1970-01-01T00:00:00.000Z',
  publishedBy: null,
  active: activeId === null,
  isDefault: true,
});
export const activeVersion = (): MockVersion => {
  const found = versions.find((version) => version.id === activeId);
  return found ? { ...found, active: true } : defaultVersion();
};
export const listVersions = (): MockVersion[] => versions.map((version) => ({ ...version, active: version.id === activeId }));
export const findVersion = (id: string): MockVersion | undefined => versions.find((version) => version.id === id);
export const draftOf = (accountId: string): MockDraft => {
  const existing = drafts.get(accountId);
  if (existing) return existing;
  const active = activeVersion();
  return { tokens: active.tokens, version: 0, updatedAt: new Date(BASE_TIME).toISOString(), baseVersionId: active.isDefault ? null : active.id };
};
export const saveDraftOf = (accountId: string, tokens: MockTokens): MockDraft => {
  const previous = draftOf(accountId);
  const next: MockDraft = { tokens, version: previous.version + 1, updatedAt: new Date().toISOString(), baseVersionId: activeId };
  drafts.set(accountId, next);
  return next;
};
export const publishDraftOf = (accountId: string, note: string, role: CpRole): MockVersion => {
  const draft = draftOf(accountId);
  const version: MockVersion = {
    id: `dsv_${versions.length + 1}`,
    tokens: draft.tokens,
    note,
    publishedAt: new Date().toISOString(),
    publishedBy: role,
    active: true,
    isDefault: false,
  };
  versions = [version, ...versions];
  activeId = version.id;
  return version;
};
export const activateVersion = (id: string | null): void => {
  activeId = id;
};

/* ───────────── Suplantación ───────────── */

const impersonations = new Map<string, MockImpersonation>();
export const impersonationOf = (accountId: string): MockImpersonation | undefined => {
  const found = impersonations.get(accountId);
  return found && Date.parse(found.expiresAt) > Date.now() ? found : undefined;
};
export const setImpersonation = (accountId: string, record: MockImpersonation | null): void => {
  if (record === null) impersonations.delete(accountId);
  else impersonations.set(accountId, record);
};

/* ───────────── Cuentas del Control Plane ───────────── */

const accountOverrides = new Map<string, CpAccount>();
export const mockAccounts = (): CpAccount[] => MOCK_ACCOUNTS.map((account) => accountOverrides.get(account.id) ?? account);
export const setMockAccountRole = (id: string, role: CpRole, extraPermissions: readonly CpPermission[]): CpAccount | null => {
  const base = MOCK_ACCOUNTS.find((account) => account.id === id);
  if (!base) return null;
  const next: CpAccount = { ...base, role, permissions: [...permissionsOf({ role, extraPermissions })] };
  accountOverrides.set(id, next);
  return next;
};

/* ───────────── Precios, promociones y avisos ───────────── */

const DEFAULT_PRICING: MockPricing = {
  plans: [
    { planId: 'plan_pro', name: 'Plan Pro', launchPriceCopMonth: 91_000, regularPriceCopMonth: 136_500 },
    { planId: 'plan_business', name: 'Plan Business', launchPriceCopMonth: 260_000, regularPriceCopMonth: 390_000 },
  ],
  launchMonths: 3,
  annualDiscountPercent: 20,
  version: 1,
  updatedAt: null,
  isDefault: true,
};
let pricing: MockPricing = DEFAULT_PRICING;
export const currentPricing = (): MockPricing => pricing;
export const setPricing = (next: MockPricing): void => {
  pricing = next;
};

const lifecycle = (item: { active: boolean; startsAt: string; endsAt: string | null }, now = Date.now()): MockPromotion['status'] => {
  if (!item.active) return 'inactive';
  if (now < Date.parse(item.startsAt)) return 'scheduled';
  if (item.endsAt !== null && now >= Date.parse(item.endsAt)) return 'ended';
  return 'running';
};
export const lifecycleOf = lifecycle;

const seedPromotions = (): MockPromotion[] => [
  { id: 'promo_1', name: 'Lanzamiento de fin de año', percentOff: 20, planIds: ['plan_pro'], startsAt: new Date(BASE_TIME - 5 * DAY_MS).toISOString(), endsAt: new Date(BASE_TIME + 25 * DAY_MS).toISOString(), active: true, status: 'running', version: 1, updatedAt: new Date(BASE_TIME).toISOString() },
  { id: 'promo_2', name: 'Black Friday', percentOff: 35, planIds: ['plan_pro', 'plan_business'], startsAt: new Date(BASE_TIME - 40 * DAY_MS).toISOString(), endsAt: new Date(BASE_TIME - 30 * DAY_MS).toISOString(), active: true, status: 'ended', version: 2, updatedAt: new Date(BASE_TIME - 30 * DAY_MS).toISOString() },
];
let promotions = seedPromotions();
export const allPromotions = (): MockPromotion[] => promotions.map((item) => ({ ...item, status: lifecycle(item) }));
export const findPromotion = (id: string): MockPromotion | undefined => promotions.find((item) => item.id === id);
export const savePromotion = (next: MockPromotion): MockPromotion => {
  promotions = promotions.some((item) => item.id === next.id) ? promotions.map((item) => (item.id === next.id ? next : item)) : [next, ...promotions];
  return { ...next, status: lifecycle(next) };
};

const seedBanners = (): MockBanner[] => [
  { id: 'ban_1', placement: 'top_bar', message: 'Conversaciones, catálogo y pedidos en un solo flujo.', linkLabel: 'Ver planes', linkUrl: '/#precios', tone: 'promo', startsAt: new Date(BASE_TIME - 10 * DAY_MS).toISOString(), endsAt: null, active: true, status: 'running', version: 1, updatedAt: new Date(BASE_TIME).toISOString() },
];
let banners = seedBanners();
export const allBanners = (): MockBanner[] => banners.map((item) => ({ ...item, status: lifecycle(item) }));
export const findBanner = (id: string): MockBanner | undefined => banners.find((item) => item.id === id);
export const saveBanner = (next: MockBanner): MockBanner => {
  banners = banners.some((item) => item.id === next.id) ? banners.map((item) => (item.id === next.id ? next : item)) : [next, ...banners];
  return { ...next, status: lifecycle(next) };
};

/* ───────────── Facturación por negocio ───────────── */

const PLAN_LIMITS: Record<'free' | 'pro' | 'business', MockBilling['limits']> = {
  free: { messages_month: 500, channels: 1, seats: 2, connectors: 0, ai_tokens: 500_000, import_rows_per_job: 500, bookings_month: 0, 'booking.professionals': 0 },
  pro: { messages_month: 5_000, channels: 5, seats: 10, connectors: 5, ai_tokens: 10_000_000, import_rows_per_job: 50_000, bookings_month: 500, 'booking.professionals': 5 },
  business: { messages_month: 25_000, channels: 20, seats: 20, connectors: 20, ai_tokens: 50_000_000, import_rows_per_job: 200_000, bookings_month: 3_000, 'booking.professionals': 25 },
};
const BILLING_POLICY = { maxTrialExtensions: 3, maxTrialExtensionDays: 14, maxManualPeriodDays: 365 };
const billings = new Map<string, MockBilling>();

const baseBilling = (tenantId: string): MockBilling => {
  const index = Number(tenantId.slice(-2)) || 0;
  const trial = index % 3 === 0;
  return {
    tenantId,
    subscription: {
      plan: trial ? 'free' : index % 3 === 1 ? 'pro' : 'business',
      status: trial ? 'trialing' : 'active',
      billingInterval: trial ? null : 'month',
      trialEndsAt: trial ? new Date(BASE_TIME + 2 * DAY_MS).toISOString() : null,
      currentPeriodEnd: trial ? null : new Date(BASE_TIME + 20 * DAY_MS).toISOString(),
      cancelAtPeriodEnd: false,
      subscribedAt: trial ? null : new Date(BASE_TIME - 40 * DAY_MS).toISOString(),
      priceCop: trial ? null : index % 3 === 1 ? 136_500 : 390_000,
      nextPriceCop: null,
      manual: false,
      trialExtensions: 0,
    },
    limits: PLAN_LIMITS[trial ? 'free' : index % 3 === 1 ? 'pro' : 'business'],
    usage: { messages_month: 120 + index * 10, channels: 1, seats: 2, connectors: 0, ai_tokens: 90_000 + index * 1_000, import_rows_per_job: 0, bookings_month: 0, 'booking.professionals': 0 },
    grants: [],
    policy: BILLING_POLICY,
  };
};
export const billingOf = (tenantId: string): MockBilling => {
  const existing = billings.get(tenantId);
  if (existing) return existing;
  const created = baseBilling(tenantId);
  billings.set(tenantId, created);
  return created;
};
export const saveBilling = (next: MockBilling): MockBilling => {
  billings.set(next.tenantId, next);
  return next;
};
export const planLimits = (plan: 'free' | 'pro' | 'business'): MockBilling['limits'] => PLAN_LIMITS[plan];

/* ───────────── Audit Log ───────────── */

const AUDIT_SEED = [
  ['tenant.suspend', 'Negocio suspendido; sesiones cerradas; pedidos abiertos: 2.', 'tenant', 'Pagos en disputa con la pasarela'],
  ['tenant.activate', 'Negocio reactivado; el acceso del panel y de la tienda vuelve.', 'tenant', 'Se resolvió la disputa con la pasarela'],
  ['user.role_change', 'Rol en el negocio: agent → admin.', 'user', 'Solicitud del propietario por correo'],
  ['user.invite', 'Invitación enviada con el rol agent.', 'invitation', null],
  ['flag.set', 'Bandera encendida de forma global; excepciones: 2.', 'flag', null],
  ['design.publish', 'Versión de diseño publicada y activa.', 'design_version', 'Ajuste de contraste del botón principal'],
  ['auth.login', 'Inicio de sesión con segundo factor.', 'cp_account', null],
] as const;

let audit: MockAudit[] = [];
let lastHash = '0'.repeat(64);
const chain = (entry: Omit<MockAudit, 'prevHash' | 'hash'>): MockAudit => {
  const prevHash = lastHash;
  const digest = hash(JSON.stringify([entry.id, entry.at, entry.action, entry.summary, prevHash])).toString(16).padStart(8, '0');
  lastHash = digest.repeat(8);
  return { ...entry, prevHash, hash: lastHash };
};

/** Añade un registro (de solo adición). Las mutaciones de los mocks lo llaman, así la auditoría cuenta lo que se hizo. */
export const pushAudit = (input: { actor: { accountId: string; role: CpRole }; action: string; summary: string; resource: { type: string; id: string; tenantId: string | null }; reason: string | null; impersonationId?: string | null }): void => {
  audit = [
    chain({
      id: `aud_${audit.length + 1}`,
      at: new Date().toISOString(),
      actor: input.actor,
      action: input.action,
      resource: input.resource,
      origin: { ip: '127.0.0.1', userAgent: 'mock' },
      impersonationId: input.impersonationId ?? null,
      reason: input.reason,
      summary: input.summary,
    }),
    ...audit,
  ];
};

const seedAudit = (): void => {
  audit = [];
  lastHash = '0'.repeat(64);
  const roles: readonly CpRole[] = ['SUPER_ADMIN', 'OPS_ADMIN', 'SUPPORT_ADMIN'];
  const tenants = allTenants();
  const entries = Array.from({ length: 48 }, (_, index) => {
    const seed = AUDIT_SEED[index % AUDIT_SEED.length] ?? AUDIT_SEED[0];
    const tenant = tenants[index % tenants.length];
    return chain({
      id: `aud_seed_${index + 1}`,
      at: new Date(BASE_TIME - (48 - index) * 7_200_000).toISOString(),
      actor: { accountId: `cpa_${index % 3}`, role: roles[index % 3] ?? 'SUPER_ADMIN' },
      action: seed[0],
      resource: { type: seed[2], id: tenant ? `${seed[2]}_${tenant.id}` : seed[2], tenantId: tenant?.id ?? null },
      origin: { ip: '10.0.0.1', userAgent: 'Mozilla/5.0' },
      impersonationId: null,
      reason: seed[3],
      summary: seed[1],
    });
  });
  audit = entries.reverse();
};
seedAudit();

export const allAudit = (): readonly MockAudit[] => audit;

/** Restablece toda la base simulada (las pruebas lo llaman entre casos). */
export const resetAdminDb = (): void => {
  users = seedUsers();
  flags = FLAG_CATALOG.map((flag) => ({ key: flag.key, description: flag.description, enabled: flag.enabled, overrides: [], version: 1 }));
  scenarios.clear();
  versions = [];
  activeId = null;
  drafts.clear();
  impersonations.clear();
  accountOverrides.clear();
  billings.clear();
  pricing = DEFAULT_PRICING;
  promotions = seedPromotions();
  banners = seedBanners();
  seedAudit();
};
