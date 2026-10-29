export type SubscriptionStatus =
  | 'trialing'
  | 'trial_expired'
  | 'free'
  | 'past_due'
  | 'canceled'
  | 'active';

export interface DevState {
  subscriptionStatus: SubscriptionStatus;
  trialDay: number;
  usagePercentage: number;
  serverTimeOffsetMs: number;
  storeStatus: 'draft' | 'published' | 'suspended';
  storeSettings: {
    legalName: string;
    nit: string;
    phone: string;
    email: string;
    address: string;
    version: number;
  };
  scenarios: {
    outOfStockCheckout: boolean;
    priceChangedCheckout: boolean;
    noCoverageAddress: boolean;
    paymentRejected: boolean;
    paymentPending: boolean;
    timeoutCheckout: boolean;
    payOnDelivery: boolean;
  };
  simulateError500: boolean;
  simulateError429: boolean;
  latencyMs: number;
}

const defaultDevState: DevState = {
  subscriptionStatus: 'trialing',
  trialDay: 11,
  usagePercentage: 25,
  serverTimeOffsetMs: 18000000, // 5 horas de diferencia respecto al navegador
  storeStatus: 'published',
  storeSettings: {
    legalName: 'Modas Medellín S.A.S.',
    nit: '900123456-1',
    phone: '+5744444444',
    email: 'contacto@modasmedellin.co',
    address: 'Calle 50 # 40-10, Medellín',
    version: 1,
  },
  scenarios: {
    outOfStockCheckout: false,
    priceChangedCheckout: false,
    noCoverageAddress: false,
    paymentRejected: false,
    paymentPending: false,
    timeoutCheckout: false,
    payOnDelivery: false,
  },
  simulateError500: false,
  simulateError429: false,
  latencyMs: 50,
};

let currentDevState: DevState = { ...defaultDevState };

export const getDevState = (): DevState => ({ ...currentDevState });

export const updateDevState = (updates: Partial<DevState>): DevState => {
  currentDevState = { ...currentDevState, ...updates };
  return currentDevState;
};

export const getServerTime = (): string => {
  return new Date(Date.now() + currentDevState.serverTimeOffsetMs).toISOString();
};

export const resetDevState = (): DevState => {
  currentDevState = { ...defaultDevState };
  return currentDevState;
};
