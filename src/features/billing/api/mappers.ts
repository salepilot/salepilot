import type { components } from '@/shared/api';
import { createMoney, type Money } from '@/shared/api/money';
import { PLAN_KEY } from './billing.constants';

type PlanDto = components['schemas']['Plan'];
type SubscriptionDto = components['schemas']['Subscription'];
type EntitlementsDto = components['schemas']['Entitlements'];
type CapabilitiesDto = components['schemas']['SubscriptionCapabilities'];
type InvoiceDto = components['schemas']['Invoice'];
export type BillingInterval = 'month' | 'year';

export interface PlanViewModel {
  id: SubscriptionDto['plan'];
  name: string;
  priceMonthly: Money;
  priceAnnually: Money;
  /** Valor mensual y anual al que pasa el plan después de `launchMonths` meses. */
  regularPriceMonthly: Money;
  regularPriceAnnually: Money;
  launchMonths: number;
  annualDiscountPercent: number;
  trialDays: number;
  limits: PlanDto['limits'];
  /** Funciones del plan: clave del contrato → incluida o no. */
  features: Record<string, boolean>;
}

export interface SubscriptionViewModel {
  plan: SubscriptionDto['plan'];
  status: SubscriptionDto['status'];
  trialEndsAt: Date | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  billingInterval: BillingInterval | null;
  /** Lo que paga hoy en cada periodo y, si hay un cambio programado, el nuevo valor y desde cuándo. */
  price: Money | null;
  nextPrice: Money | null;
  priceChangesAt: Date | null;
  gracePeriodEndsAt: Date | null;
  dataRetentionEndsAt: Date | null;
  /** Bajada programada: plan al que pasará y desde cuándo. */
  pendingPlan: SubscriptionDto['plan'] | null;
  pendingChangeAt: Date | null;
  /** Lo que el servidor habilita hoy (cancelar, reactivar, cambiar de plan); la interfaz no lo deduce del plan ni del estado. */
  capabilities: CapabilitiesDto;
  serverTime: Date;
}

export interface EntitlementsViewModel {
  limits: Record<string, number>;
  features: Record<string, boolean>;
  usage: Record<string, number>;
  /** Fecha en que se reinicia el cupo mensual. */
  usageResetsAt: Date | null;
}

export interface InvoiceViewModel {
  id: string;
  issuedAt: Date;
  amount: Money;
  status: InvoiceDto['status'];
  documentUrl: string | null;
}

export interface UsageItemViewModel {
  date: string;
  metric: string;
  count: number;
}

/** Sin respuesta del servidor sobre capacidades no se ofrece ninguna acción (mínimo privilegio). */
export const NO_CAPABILITIES: CapabilitiesDto = { canCancel: false, canReactivate: false, planChange: { mode: 'checkout', targets: [] } };

const toDate = (value: string | null | undefined): Date | null => (value ? new Date(value) : null);

export const mapPlanDtoToViewModel = (dto: PlanDto): PlanViewModel => ({
  // El contrato identifica los planes como "plan_pro"; la interfaz usa la clave corta.
  id: PLAN_KEY[dto.id],
  name: dto.name,
  priceMonthly: createMoney(dto.priceCopMonth),
  priceAnnually: createMoney(dto.priceCopYear),
  regularPriceMonthly: createMoney(dto.regularPriceCopMonth),
  regularPriceAnnually: createMoney(dto.regularPriceCopYear),
  launchMonths: dto.launchMonths,
  annualDiscountPercent: dto.annualDiscountPercent,
  trialDays: dto.trialDays,
  limits: dto.limits,
  features: dto.features,
});

export const mapSubscriptionDtoToViewModel = (dto: SubscriptionDto): SubscriptionViewModel => ({
  plan: dto.plan,
  status: dto.status,
  trialEndsAt: toDate(dto.trialEndsAt),
  currentPeriodEnd: toDate(dto.currentPeriodEnd),
  cancelAtPeriodEnd: dto.cancelAtPeriodEnd,
  billingInterval: dto.billingInterval ?? null,
  price: dto.priceCop == null ? null : createMoney(dto.priceCop),
  nextPrice: dto.nextPriceCop == null ? null : createMoney(dto.nextPriceCop),
  priceChangesAt: toDate(dto.priceChangesAt),
  gracePeriodEndsAt: toDate(dto.gracePeriodEndsAt),
  dataRetentionEndsAt: toDate(dto.dataRetentionEndsAt),
  pendingPlan: dto.pendingPlan ?? null,
  pendingChangeAt: toDate(dto.pendingChangeAt),
  capabilities: dto.capabilities ?? NO_CAPABILITIES,
  serverTime: new Date(dto.serverTime),
});

export const mapEntitlementsDtoToViewModel = (dto: EntitlementsDto): EntitlementsViewModel => ({
  limits: dto.limits,
  features: dto.features,
  usage: dto.usage,
  usageResetsAt: toDate(dto.usageResetsAt),
});

export const mapInvoiceDtoToViewModel = (dto: InvoiceDto): InvoiceViewModel => ({
  id: dto.id,
  issuedAt: new Date(dto.issuedAt),
  amount: createMoney(dto.amountCop),
  status: dto.status,
  documentUrl: dto.documentUrl ?? null,
});
