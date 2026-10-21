import React, { createContext, useContext, useState, useEffect } from 'react';
import { SubscriptionPlan } from '../types/api';
import { getTrialConfig } from '../config/paymentConfig';

export type PlanFeature = 'odoo_sync' | 'unlimited_bots' | 'custom_rbac' | 'multi_channel' | 'export_data' | 'team_management';

export interface PlanConfig {
  id: SubscriptionPlan;
  name: string;
  price: string;
  maxBots: number;
  maxLeadsPerDay: number;
  maxUsers: number;
  maxOdooSyncs: number;
  allowedChannels: string[];
  features: string[];
  hasOdoo: boolean;
  canManageTeam: boolean;
}

export const PLAN_CONFIGS: Record<SubscriptionPlan, PlanConfig> = {
  starter: {
    id: 'starter',
    name: 'Iniciador',
    price: '$29',
    maxBots: 1,
    maxLeadsPerDay: 50,
    maxUsers: 1,
    maxOdooSyncs: 0,
    allowedChannels: ['WhatsApp'],
    hasOdoo: false,
    canManageTeam: false,
    features: ['1 Bot de WhatsApp', 'Hasta 50 leads/día', '1 Usuario administrador', 'Soporte por email']
  },
  pro: {
    id: 'pro',
    name: 'Pro',
    price: '$79',
    maxBots: 5,
    maxLeadsPerDay: 500,
    maxUsers: 5,
    maxOdooSyncs: 100,
    allowedChannels: ['WhatsApp', 'Instagram', 'Facebook Messenger'],
    hasOdoo: true,
    canManageTeam: true,
    features: ['5 Bots multicanal', 'WhatsApp & Instagram', 'Hasta 500 leads/día', '5 Vendedores incluidos', 'Sincronización Odoo ERP']
  },
  business: {
    id: 'business',
    name: 'Negocios',
    price: '$199',
    maxBots: 20,
    maxLeadsPerDay: 5000,
    maxUsers: 20,
    maxOdooSyncs: 1000,
    allowedChannels: ['WhatsApp', 'Instagram', 'Facebook Messenger'],
    hasOdoo: true,
    canManageTeam: true,
    features: ['20 Bots ilimitados', 'Todos los canales incluidos', 'Leads de alto volumen', 'Hasta 20 usuarios', 'Soporte prioritario 24/7']
  }
};

export interface FeatureUsageMetric {
  id: string;
  label: string;
  unit: string;
  current: number;
  max: number;
  remaining: number;
  percentage: number;
  isComplete: boolean;
  canUpgrade: boolean;
}

interface SubscriptionContextType {
  plan: SubscriptionPlan;
  isTrialActive: boolean;
  trialTotalDays: number;
  trialDaysRemaining: number;
  currentPlanConfig: PlanConfig;
  leadsToday: number;
  botsConnected: number;
  usersCount: number;
  odooSyncsToday: number;
  getUsageMetrics: () => {
    leads: FeatureUsageMetric;
    bots: FeatureUsageMetric;
    users: FeatureUsageMetric;
    odoo: FeatureUsageMetric;
    trial: { daysRemaining: number; totalDays: number; percentage: number };
  };
  upgradePlan: (plan: SubscriptionPlan) => void;
  incrementLeads: () => boolean;
  resetDailyUsage: () => void;
  setTrialActive: (active: boolean) => void;
  setTrialDays: (days: number) => void;
  hasFeature: (feature: PlanFeature) => boolean;
  isFeatureGated: (feature: PlanFeature) => { gated: boolean; requiredPlan: string; reason: string };
}

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const SubscriptionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const trialConfig = getTrialConfig();

  // Load persisted subscription state if present
  const [plan, setPlan] = useState<SubscriptionPlan>(() => {
    const saved = localStorage.getItem('salepilot_subscription_plan');
    return (saved as SubscriptionPlan) || 'starter';
  });

  const [isTrialActive, setIsTrialActive] = useState<boolean>(() => {
    const saved = localStorage.getItem('salepilot_is_trial');
    return saved !== null ? saved === 'true' : true;
  });

  const [trialDaysRemaining, setTrialDaysRemaining] = useState<number>(() => {
    const saved = localStorage.getItem('salepilot_trial_days');
    return saved !== null ? Number(saved) : trialConfig.totalDays;
  });

  // Feature usage counters
  const [leadsToday, setLeadsToday] = useState<number>(() => {
    const saved = localStorage.getItem('salepilot_leads_today');
    return saved !== null ? Number(saved) : 3; // Initial demo state: 3 of 5
  });

  const [botsConnected] = useState<number>(1); // 1 active WhatsApp bot
  const [usersCount] = useState<number>(1); // 1 Superadmin user
  const [odooSyncsToday, setOdooSyncsToday] = useState<number>(0);

  useEffect(() => {
    localStorage.setItem('salepilot_subscription_plan', plan);
    localStorage.setItem('salepilot_is_trial', String(isTrialActive));
    localStorage.setItem('salepilot_trial_days', String(trialDaysRemaining));
    localStorage.setItem('salepilot_leads_today', String(leadsToday));
  }, [plan, isTrialActive, trialDaysRemaining, leadsToday]);

  const currentPlanConfig = PLAN_CONFIGS[plan];

  // In Free Trial, override limits to strict requirements: 5 leads/day, 1 bot, 1 user, 0 Odoo syncs
  const effectiveLimits = isTrialActive
    ? {
        maxLeads: 5,
        maxBots: 1,
        maxUsers: 1,
        maxOdooSyncs: 0,
      }
    : {
        maxLeads: currentPlanConfig.maxLeadsPerDay,
        maxBots: currentPlanConfig.maxBots,
        maxUsers: currentPlanConfig.maxUsers,
        maxOdooSyncs: currentPlanConfig.maxOdooSyncs,
      };

  const upgradePlan = (newPlan: SubscriptionPlan) => {
    setPlan(newPlan);
    setIsTrialActive(false);
    // Reset Odoo sync count when upgrading to allow syncs
    if (newPlan !== 'starter') {
      setOdooSyncsToday(5);
    }
  };

  const incrementLeads = (): boolean => {
    if (leadsToday >= effectiveLimits.maxLeads) {
      return false; // Limit reached
    }
    setLeadsToday(prev => prev + 1);
    return true;
  };

  const resetDailyUsage = () => {
    setLeadsToday(0);
  };

  const getUsageMetrics = () => {
    // 1. Leads Metric
    const leadsMax = effectiveLimits.maxLeads;
    const leadsRemaining = Math.max(0, leadsMax - leadsToday);
    const leadsPct = Math.min(100, Math.round((leadsToday / leadsMax) * 100));

    // 2. Bots Metric
    const botsMax = effectiveLimits.maxBots;
    const botsRemaining = Math.max(0, botsMax - botsConnected);
    const botsPct = Math.min(100, Math.round((botsConnected / botsMax) * 100));

    // 3. Users Metric
    const usersMax = effectiveLimits.maxUsers;
    const usersRemaining = Math.max(0, usersMax - usersCount);
    const usersPct = Math.min(100, Math.round((usersCount / usersMax) * 100));

    // 4. Odoo Sync Metric
    const odooMax = effectiveLimits.maxOdooSyncs;
    const odooRemaining = Math.max(0, odooMax - odooSyncsToday);
    const odooPct = odooMax > 0 ? Math.min(100, Math.round((odooSyncsToday / odooMax) * 100)) : 100;

    // 5. Trial Metric
    const totalDays = trialConfig.totalDays;
    const trialDaysElapsed = Math.max(0, totalDays - trialDaysRemaining);
    const trialPct = Math.min(100, Math.round((trialDaysElapsed / totalDays) * 100));

    return {
      leads: {
        id: 'leads',
        label: 'Leads diarios',
        unit: 'leads',
        current: leadsToday,
        max: leadsMax,
        remaining: leadsRemaining,
        percentage: leadsPct,
        isComplete: leadsToday >= leadsMax,
        canUpgrade: true,
      },
      bots: {
        id: 'bots',
        label: 'Canales / Bots activos',
        unit: 'bots',
        current: botsConnected,
        max: botsMax,
        remaining: botsRemaining,
        percentage: botsPct,
        isComplete: botsConnected >= botsMax,
        canUpgrade: true,
      },
      users: {
        id: 'users',
        label: 'Usuarios y Vendedores',
        unit: 'usuarios',
        current: usersCount,
        max: usersMax,
        remaining: usersRemaining,
        percentage: usersPct,
        isComplete: usersCount >= usersMax,
        canUpgrade: true,
      },
      odoo: {
        id: 'odoo',
        label: 'Sincronización Odoo ERP',
        unit: 'sincronizaciones',
        current: odooSyncsToday,
        max: odooMax,
        remaining: odooRemaining,
        percentage: odooPct,
        isComplete: odooMax === 0 || odooSyncsToday >= odooMax,
        canUpgrade: true,
      },
      trial: {
        daysRemaining: trialDaysRemaining,
        totalDays: totalDays,
        percentage: trialPct,
      }
    };
  };

  const hasFeature = (feature: PlanFeature): boolean => {
    if (isTrialActive && trialDaysRemaining > 0) {
      switch (feature) {
        case 'export_data':
          return true;
        case 'odoo_sync':
          return false;
        case 'multi_channel':
          return false;
        case 'team_management':
        case 'custom_rbac':
          return false;
        case 'unlimited_bots':
          return false;
        default:
          return false;
      }
    }

    switch (feature) {
      case 'odoo_sync':
        return currentPlanConfig.hasOdoo;
      case 'team_management':
        return currentPlanConfig.canManageTeam;
      case 'custom_rbac':
        return plan === 'business';
      case 'unlimited_bots':
        return plan === 'business';
      case 'multi_channel':
        return plan === 'pro' || plan === 'business';
      case 'export_data':
        return true;
      default:
        return false;
    }
  };

  const isFeatureGated = (feature: PlanFeature): { gated: boolean; requiredPlan: string; reason: string } => {
    const allowed = hasFeature(feature);
    if (allowed) return { gated: false, requiredPlan: '', reason: '' };

    if (feature === 'odoo_sync') {
      return {
        gated: true,
        requiredPlan: 'Pro',
        reason: 'La sincronización con Odoo está disponible a partir del Plan Pro.'
      };
    }
    if (feature === 'multi_channel') {
      return {
        gated: true,
        requiredPlan: 'Pro',
        reason: 'Durante la prueba gratuita solo está disponible WhatsApp. Actualiza para conectar Instagram y otros canales.'
      };
    }
    if (feature === 'team_management' || feature === 'custom_rbac') {
      return {
        gated: true,
        requiredPlan: 'Pro',
        reason: 'La gestión de múltiples usuarios está disponible a partir del Plan Pro.'
      };
    }
    if (feature === 'unlimited_bots') {
      return {
        gated: true,
        requiredPlan: 'Negocios',
        reason: 'La conexión de bots adicionales está reservada para el Plan Negocios.'
      };
    }

    return { gated: true, requiredPlan: 'Pro', reason: 'Esta función requiere un plan de pago.' };
  };

  return (
    <SubscriptionContext.Provider
      value={{
        plan,
        isTrialActive,
        trialTotalDays: trialConfig.totalDays,
        trialDaysRemaining,
        currentPlanConfig,
        leadsToday,
        botsConnected,
        usersCount,
        odooSyncsToday,
        getUsageMetrics,
        upgradePlan,
        incrementLeads,
        resetDailyUsage,
        setTrialActive: setIsTrialActive,
        setTrialDays: setTrialDaysRemaining,
        hasFeature,
        isFeatureGated
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
};

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (!context) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};
