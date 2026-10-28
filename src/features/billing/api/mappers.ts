import type { components } from '@/shared/api';
import { createMoney, type Money } from '@/shared/api/money';
import { PLAN_KEY } from './billing.constants';

type PlanDto = components['schemas']['Plan'];
type SubscriptionDto = components['schemas']['Subscription'];
type EntitlementsDto = components['schemas']['Entitlements'];

export interface PlanViewModel {
  id: SubscriptionDto['plan'];
  name: string;
  priceMonthly: Money;
  priceAnnually: Money;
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
  gracePeriodEndsAt: Date | null;
  dataRetentionEndsAt: Date | null;
  trialExtensionAvailable: boolean;
  serverTime: Date;
}

export interface EntitlementsViewModel {
  limits: Record<string, number>;
  features: Record<string, boolean>;
  usage: Record<string, number>;
}

export interface UsageItemViewModel {
  date: string;
  metric: string;
  count: number;
}

const toDate = (value: string | null | undefined): Date | null => (value ? new Date(value) : null);

export const mapPlanDtoToViewModel = (dto: PlanDto): PlanViewModel => ({
  // El contrato identifica los planes como "plan_pro"; la interfaz usa la clave corta.
  id: PLAN_KEY[dto.id],
  name: dto.name,
  priceMonthly: createMoney(dto.priceCopMonth),
  priceAnnually: createMoney(dto.priceCopYear),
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
  gracePeriodEndsAt: toDate(dto.gracePeriodEndsAt),
  dataRetentionEndsAt: toDate(dto.dataRetentionEndsAt),
  trialExtensionAvailable: dto.trialExtensionAvailable,
  serverTime: new Date(dto.serverTime),
});

export const mapEntitlementsDtoToViewModel = (dto: EntitlementsDto): EntitlementsViewModel => ({
  limits: dto.limits,
  features: dto.features,
  usage: dto.usage,
});
