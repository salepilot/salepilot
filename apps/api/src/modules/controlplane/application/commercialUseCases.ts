import type { JsonResponse } from '../../../http/contract/routeKit.js';
import { notFound, validationFailed, versionConflict } from '../../../shared/errors.js';
import { newId } from '../../../shared/ids.js';
import type { Clock } from '../../auth/application/ports.js';
import {
  COMMERCIAL_POLICY,
  PAID_PLAN_IDS,
  bannerProblems,
  lifecycleOf,
  pricingProblems,
  promotionProblems,
  type BannerInput,
  type BannerRecord,
  type PaidPlanId,
  type PricingConfig,
  type PricingRecord,
  type PromotionInput,
  type PromotionRecord,
} from '../domain/commercial.js';
import type { CpRequestContext } from '../domain/types.js';
import { recordAudit } from './audit.js';
import { assertVersion } from './concurrency.js';
import { requireScope } from './guard.js';
import type { AuditStore, CpBannerStore, CpPricingStore, CpPromotionStore } from './ports.js';
import { cleanReason, type RequestOrigin } from './tenantUseCases.js';

export interface PricingDefaults {
  names: Readonly<Record<PaidPlanId, string>>;
  config: PricingConfig;
}

export interface CpCommercialDeps {
  pricing: CpPricingStore;
  promotions: CpPromotionStore;
  banners: CpBannerStore;
  pricingDefaults: PricingDefaults;
  audit: AuditStore;
  clock: Clock;
}

export type CpPricingView = JsonResponse<'cpPricingGet', 200>;
export type CpPromotionView = JsonResponse<'cpPromotionCreate', 201>;
export type CpBannerView = JsonResponse<'cpBannerCreate', 201>;

const actorOf = (actor: CpRequestContext): { accountId: string; role: typeof actor.account.role } => ({ accountId: actor.account.id, role: actor.account.role });

const failWith = (problems: ReadonlyArray<{ field: string; error: string }>): void => {
  if (problems.length > 0) {
    throw validationFailed(problems);
  }
};

/* ───────────────────────────── Precios ───────────────────────────── */

const loadPricing = async (deps: CpCommercialDeps): Promise<PricingRecord & { isDefault: boolean }> => {
  const stored = await deps.pricing.get();
  return stored ? { ...stored, isDefault: false } : { config: deps.pricingDefaults.config, version: 1, updatedAt: null, isDefault: true };
};

const toPricingView = (deps: CpCommercialDeps, record: PricingRecord & { isDefault: boolean }): CpPricingView => ({
  plans: PAID_PLAN_IDS.map((planId) => ({ planId, name: deps.pricingDefaults.names[planId], ...record.config.plans[planId] })),
  launchMonths: record.config.launchMonths,
  annualDiscountPercent: record.config.annualDiscountPercent,
  version: record.version,
  updatedAt: record.updatedAt ? record.updatedAt.toISOString() : null,
  isDefault: record.isDefault,
});

export const getPricing = async (deps: CpCommercialDeps): Promise<CpPricingView> => toPricingView(deps, await loadPricing(deps));

const money = (value: number): string => value.toLocaleString('es-CO');

/**
 * Cambia los precios de Pro y Business (permiso `billing:write`, solo SUPER_ADMIN). Motivo obligatorio; `If-Match` y
 * guardado atómico por versión; un cambio de más de 5 veces el valor vigente se rechaza (error de dedo). Lo que ya cobra
 * una pasarela no cambia solo: hoy los precios son los que muestran el panel y la landing.
 */
export const setPricing = async (
  deps: CpCommercialDeps,
  actor: CpRequestContext,
  expectedVersion: number,
  input: { plans: ReadonlyArray<{ planId: PaidPlanId } & PricingConfig['plans'][PaidPlanId]>; launchMonths: number; annualDiscountPercent: number; reason: string },
  origin: RequestOrigin,
): Promise<CpPricingView> => {
  requireScope(actor, 'billing:write', { kind: 'global' });
  const reason = cleanReason(input.reason);
  const current = await loadPricing(deps);
  assertVersion(current.version, expectedVersion);
  const byPlan = new Map(input.plans.map((plan) => [plan.planId, plan]));
  const missing = PAID_PLAN_IDS.filter((planId) => !byPlan.has(planId));
  failWith(missing.map((planId) => ({ field: 'plans', error: `Falta el precio de ${planId}.` })));
  const plans = Object.fromEntries(
    PAID_PLAN_IDS.map((planId) => {
      const price = byPlan.get(planId);
      return [planId, { launchPriceCopMonth: price?.launchPriceCopMonth ?? 0, regularPriceCopMonth: price?.regularPriceCopMonth ?? 0 }];
    }),
  );
  const next: PricingConfig = {
    plans: { plan_pro: plans['plan_pro'] ?? current.config.plans.plan_pro, plan_business: plans['plan_business'] ?? current.config.plans.plan_business },
    launchMonths: input.launchMonths,
    annualDiscountPercent: input.annualDiscountPercent,
  };
  failWith(pricingProblems(next, current.config));
  const saved = await deps.pricing.save(next, expectedVersion, deps.clock.now());
  if (saved === 'conflict') {
    throw versionConflict();
  }
  const diff = PAID_PLAN_IDS.map((planId) => {
    const before = current.config.plans[planId];
    const after = next.plans[planId];
    return `${planId}: lanzamiento ${money(before.launchPriceCopMonth)} → ${money(after.launchPriceCopMonth)}, regular ${money(before.regularPriceCopMonth)} → ${money(after.regularPriceCopMonth)}`;
  });
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'pricing.set',
    resource: { type: 'pricing', id: 'plans', tenantId: null },
    origin,
    impersonationId: null,
    reason,
    summary: `${diff.join('; ')}; meses de lanzamiento ${current.config.launchMonths} → ${next.launchMonths}; descuento anual ${current.config.annualDiscountPercent} → ${next.annualDiscountPercent} %.`,
  });
  return getPricing(deps);
};

/* ───────────────────────────── Promociones ───────────────────────────── */

const toPromotionView = (record: PromotionRecord, now: Date): CpPromotionView => ({
  id: record.id,
  name: record.name,
  percentOff: record.percentOff,
  planIds: record.planIds,
  startsAt: record.startsAt.toISOString(),
  endsAt: record.endsAt.toISOString(),
  active: record.active,
  status: lifecycleOf(record, now),
  version: record.version,
  updatedAt: record.updatedAt.toISOString(),
});

export const listPromotions = async (deps: CpCommercialDeps): Promise<CpPromotionView[]> => {
  const now = deps.clock.now();
  return (await deps.promotions.list()).map((record) => toPromotionView(record, now));
};

const cleanPromotion = (input: PromotionInput): PromotionInput => ({ ...input, name: input.name.trim() });

export const createPromotion = async (
  deps: CpCommercialDeps,
  actor: CpRequestContext,
  raw: PromotionInput & { reason: string },
  origin: RequestOrigin,
): Promise<CpPromotionView> => {
  requireScope(actor, 'billing:write', { kind: 'global' });
  const reason = cleanReason(raw.reason);
  const input = cleanPromotion(raw);
  failWith(promotionProblems(input));
  if ((await deps.promotions.count()) >= COMMERCIAL_POLICY.maxPromotions) {
    throw validationFailed([{ field: 'name', error: 'Se alcanzó el máximo de promociones guardadas; desactiva o reutiliza una.' }]);
  }
  const now = deps.clock.now();
  const record: PromotionRecord = { id: newId('promo'), ...input, version: 1, createdAt: now, updatedAt: now };
  await deps.promotions.insert(record);
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'promotion.create',
    resource: { type: 'promotion', id: record.id, tenantId: null },
    origin,
    impersonationId: null,
    reason,
    summary: `Promoción «${record.name}»: ${record.percentOff} % en ${record.planIds.join(', ')} del ${record.startsAt.toISOString().slice(0, 10)} al ${record.endsAt.toISOString().slice(0, 10)}${record.active ? '' : ' (inactiva)'}.`,
  });
  return toPromotionView(record, now);
};

export const updatePromotion = async (
  deps: CpCommercialDeps,
  actor: CpRequestContext,
  id: string,
  expectedVersion: number,
  raw: PromotionInput & { reason: string },
  origin: RequestOrigin,
): Promise<CpPromotionView> => {
  requireScope(actor, 'billing:write', { kind: 'global' });
  const reason = cleanReason(raw.reason);
  const input = cleanPromotion(raw);
  failWith(promotionProblems(input));
  const current = await deps.promotions.get(id);
  if (current === null) {
    throw notFound();
  }
  assertVersion(current.version, expectedVersion);
  const now = deps.clock.now();
  const next: PromotionRecord = { ...current, ...input, version: current.version + 1, updatedAt: now };
  if ((await deps.promotions.save(next, expectedVersion)) === 'conflict') {
    throw versionConflict();
  }
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: current.active && !next.active ? 'promotion.deactivate' : 'promotion.update',
    resource: { type: 'promotion', id, tenantId: null },
    origin,
    impersonationId: null,
    reason,
    summary: `Promoción «${next.name}»: ${next.percentOff} % en ${next.planIds.join(', ')}${next.active ? '' : ' (inactiva)'}.`,
  });
  return toPromotionView(next, now);
};

/* ───────────────────────────── Avisos ───────────────────────────── */

const toBannerView = (record: BannerRecord, now: Date): CpBannerView => ({
  id: record.id,
  placement: record.placement,
  message: record.message,
  linkLabel: record.linkLabel,
  linkUrl: record.linkUrl,
  tone: record.tone,
  startsAt: record.startsAt.toISOString(),
  endsAt: record.endsAt ? record.endsAt.toISOString() : null,
  active: record.active,
  status: lifecycleOf(record, now),
  version: record.version,
  updatedAt: record.updatedAt.toISOString(),
});

export const listBanners = async (deps: CpCommercialDeps): Promise<CpBannerView[]> => {
  const now = deps.clock.now();
  return (await deps.banners.list()).map((record) => toBannerView(record, now));
};

const cleanBanner = (input: BannerInput): BannerInput => ({
  ...input,
  message: input.message.trim(),
  linkLabel: input.linkUrl === null ? null : (input.linkLabel?.trim() ?? null),
  linkUrl: input.linkUrl === null ? null : input.linkUrl.trim(),
});

export const createBanner = async (deps: CpCommercialDeps, actor: CpRequestContext, raw: BannerInput, origin: RequestOrigin): Promise<CpBannerView> => {
  requireScope(actor, 'design:publish', { kind: 'global' });
  const input = cleanBanner(raw);
  failWith(bannerProblems(input));
  if ((await deps.banners.count()) >= COMMERCIAL_POLICY.maxBanners) {
    throw validationFailed([{ field: 'message', error: 'Se alcanzó el máximo de avisos guardados; desactiva o reutiliza uno.' }]);
  }
  const now = deps.clock.now();
  const record: BannerRecord = { id: newId('ban'), ...input, version: 1, updatedAt: now };
  await deps.banners.insert(record);
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: 'banner.create',
    resource: { type: 'banner', id: record.id, tenantId: null },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Aviso ${record.placement === 'top_bar' ? 'de la barra superior' : 'de precios'} (${record.tone})${record.active ? '' : ' (inactivo)'}.`,
  });
  return toBannerView(record, now);
};

export const updateBanner = async (
  deps: CpCommercialDeps,
  actor: CpRequestContext,
  id: string,
  expectedVersion: number,
  raw: BannerInput,
  origin: RequestOrigin,
): Promise<CpBannerView> => {
  requireScope(actor, 'design:publish', { kind: 'global' });
  const input = cleanBanner(raw);
  failWith(bannerProblems(input));
  const current = await deps.banners.get(id);
  if (current === null) {
    throw notFound();
  }
  assertVersion(current.version, expectedVersion);
  const now = deps.clock.now();
  const next: BannerRecord = { ...current, ...input, version: current.version + 1, updatedAt: now };
  if ((await deps.banners.save(next, expectedVersion)) === 'conflict') {
    throw versionConflict();
  }
  await recordAudit(deps, {
    actor: actorOf(actor),
    action: current.active && !next.active ? 'banner.deactivate' : 'banner.update',
    resource: { type: 'banner', id, tenantId: null },
    origin,
    impersonationId: null,
    reason: null,
    summary: `Aviso ${next.placement === 'top_bar' ? 'de la barra superior' : 'de precios'} (${next.tone})${next.active ? '' : ' (inactivo)'}.`,
  });
  return toBannerView(next, now);
};

/* ───────────────────────────── Landing (público) ───────────────────────────── */

export type LandingContentView = JsonResponse<'getLandingContent', 200>;

/** Solo lo vigente y solo lo que la página necesita: nada de versiones, fechas de edición ni cuentas. */
export const getLandingContent = async (deps: CpCommercialDeps): Promise<LandingContentView> => {
  const now = deps.clock.now();
  const banners = (await deps.banners.list()).filter((record) => lifecycleOf(record, now) === 'running');
  const promotions = (await deps.promotions.list()).filter((record) => lifecycleOf(record, now) === 'running');
  return {
    banners: banners.map((record) => ({ id: record.id, placement: record.placement, message: record.message, linkLabel: record.linkLabel, linkUrl: record.linkUrl, tone: record.tone })),
    promotions: promotions.map((record) => ({ id: record.id, name: record.name, percentOff: record.percentOff, planIds: record.planIds, endsAt: record.endsAt.toISOString() })),
  };
};
