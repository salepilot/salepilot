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

export const mapPlanDtoToViewModel = (dto: Plan): PlanViewModel => {
  const planId = dto.id.replace('plan_', '') as 'free' | 'pro' | 'business';
  const featuresList = Object.entries(dto.features)
    .filter(([, enabled]) => enabled)
    .map(([key]) => key);

  return {
    id: planId,
    name: dto.name,
    description: '', // API Plan missing description
    priceMonthly: createMoney(dto.priceCopMonth, 'COP'),
    priceAnnually: createMoney(dto.priceCopYear, 'COP'),
    currency: 'COP',
    features: featuresList,
    limits: dto.limits,
  };
};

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

export const mapEntitlementsDtoToViewModel = (dto: Entitlements): EntitlementsViewModel => {
  return {
    limits: {
      messages_month: dto.limits?.messages_month ?? 0,
      channels: dto.limits?.channels ?? 0,
      seats: dto.limits?.seats ?? 0,
      connectors: dto.limits?.connectors ?? 0,
      ai_tokens: dto.limits?.ai_tokens ?? 0,
    },
    features: {
      'channels.instagram': !!dto.features?.['channels.instagram'],
      'bot.simulator': !!dto.features?.['bot.simulator'],
      'analytics.export': !!dto.features?.['analytics.export'],
      'store.assistant': !!dto.features?.['store.assistant'],
    },
  };
};
