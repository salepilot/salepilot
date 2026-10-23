import type { Plan, SubscriptionSchema, Entitlements } from '@/shared/api';
import { createMoney, type Money } from '@/shared/api/money';

export interface PlanViewModel {
  id: 'free' | 'pro' | 'business';
  name: string;
  description: string;
  priceMonthly: Money;
  priceAnnually: Money;
  currency: string;
  features: string[];
  limits: {
    messages_month: number;
    channels: number;
    seats: number;
    connectors: number;
    ai_tokens: number;
  };
}

export interface SubscriptionViewModel {
  plan: 'free' | 'pro' | 'business';
  status: 'trialing' | 'active' | 'past_due' | 'canceled' | 'trial_expired' | 'free';
  trialEndsAt?: Date | undefined;
  currentPeriodEnd?: Date | undefined;
  cancelAtPeriodEnd?: boolean | undefined;
  gracePeriodEndsAt?: Date | undefined;
  dataRetentionEndsAt?: Date | undefined;
  trialExtensionAvailable?: boolean | undefined;
  serverTime: Date;
}

export interface EntitlementsViewModel {
  limits: {
    messages_month: number;
    channels: number;
    seats: number;
    connectors: number;
    ai_tokens: number;
  };
  features: {
    'channels.instagram': boolean;
    'bot.simulator': boolean;
    'analytics.export': boolean;
    'store.assistant': boolean;
  };
}

export interface UsageMetricViewModel {
  used: number;
  limit: number;
  percentage: number;
}

export const mapPlanDtoToViewModel = (dto: Plan): PlanViewModel => ({
  id: dto.id,
  name: dto.name,
  description: dto.description,
  priceMonthly: createMoney(dto.priceMonthly, dto.currency || 'COP'),
  priceAnnually: createMoney(dto.priceAnnually, dto.currency || 'COP'),
  currency: dto.currency || 'COP',
  features: dto.features,
  limits: dto.limits,
});

export const mapSubscriptionDtoToViewModel = (dto: SubscriptionSchema): SubscriptionViewModel => ({
  plan: dto.plan,
  status: dto.status,
  ...(dto.trialEndsAt ? { trialEndsAt: new Date(dto.trialEndsAt) } : {}),
  ...(dto.currentPeriodEnd ? { currentPeriodEnd: new Date(dto.currentPeriodEnd) } : {}),
  ...(dto.cancelAtPeriodEnd !== undefined ? { cancelAtPeriodEnd: dto.cancelAtPeriodEnd } : {}),
  ...(dto.gracePeriodEndsAt ? { gracePeriodEndsAt: new Date(dto.gracePeriodEndsAt) } : {}),
  ...(dto.dataRetentionEndsAt ? { dataRetentionEndsAt: new Date(dto.dataRetentionEndsAt) } : {}),
  ...(dto.trialExtensionAvailable !== undefined ? { trialExtensionAvailable: dto.trialExtensionAvailable } : {}),
  serverTime: new Date(dto.serverTime),
});

export const mapEntitlementsDtoToViewModel = (dto: Entitlements): EntitlementsViewModel => ({
  limits: dto.limits,
  features: dto.features,
});
