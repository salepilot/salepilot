export type SubscriptionLifecycle =
  | 'trialing_day_1'
  | 'trialing_day_8'
  | 'trialing_day_11'
  | 'trialing_last_day'
  | 'trial_expired'
  | 'free'
  | 'past_due'
  | 'canceled';

export type CheckoutScenario =
  | 'none'
  | 'stock_exhausted'
  | 'price_changed'
  | 'out_of_coverage'
  | 'payment_rejected'
  | 'payment_pending'
  | 'timeout'
  | 'cash_on_delivery'
  | 'reload_last_step';

export interface DevSimulationState {
  subscriptionLifecycle: SubscriptionLifecycle;
  usagePercentages: {
    messages_month: number;
    channels: number;
    seats: number;
    connectors: number;
    ai_tokens: number;
  };
  blockedFeatures: {
    'channels.instagram': boolean;
    'bot.simulator': boolean;
    'analytics.export': boolean;
    'store.assistant': boolean;
  };
  serverTimeOffsetHours: number;
  checkoutScenario: CheckoutScenario;
  simulatedErrors: {
    error500: boolean;
    rateLimit429: boolean;
    latencyMs: number;
  };
}

class DevStateManager {
  private state: DevSimulationState = {
    subscriptionLifecycle: 'trialing_day_1',
    usagePercentages: {
      messages_month: 20,
      channels: 25,
      seats: 40,
      connectors: 25,
      ai_tokens: 15,
    },
    blockedFeatures: {
      'channels.instagram': false,
      'bot.simulator': false,
      'analytics.export': false,
      'store.assistant': false,
    },
    serverTimeOffsetHours: 0,
    checkoutScenario: 'none',
    simulatedErrors: {
      error500: false,
      rateLimit429: false,
      latencyMs: 30,
    },
  };

  private listeners: (() => void)[] = [];

  getState(): Readonly<DevSimulationState> {
    return this.state;
  }

  setSubscriptionLifecycle(lifecycle: SubscriptionLifecycle): void {
    this.state.subscriptionLifecycle = lifecycle;
    this.notify();
  }

  setUsage(metric: keyof DevSimulationState['usagePercentages'], percentage: number): void {
    this.state.usagePercentages[metric] = Math.max(0, Math.min(100, percentage));
    this.notify();
  }

  setFeatureBlocked(feature: keyof DevSimulationState['blockedFeatures'], blocked: boolean): void {
    this.state.blockedFeatures[feature] = blocked;
    this.notify();
  }

  setServerTimeOffsetHours(hours: number): void {
    this.state.serverTimeOffsetHours = hours;
    this.notify();
  }

  setCheckoutScenario(scenario: CheckoutScenario): void {
    this.state.checkoutScenario = scenario;
    this.notify();
  }

  setSimulatedErrors(errors: Partial<DevSimulationState['simulatedErrors']>): void {
    this.state.simulatedErrors = {
      ...this.state.simulatedErrors,
      ...errors,
    };
    this.notify();
  }

  getSimulatedServerTime(): Date {
    const now = new Date();
    // Añadir offset en horas
    return new Date(now.getTime() + this.state.serverTimeOffsetHours * 3600 * 1000);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  private notify(): void {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch {
        // ignore listener errors
      }
    });
  }

  reset(): void {
    this.state = {
      subscriptionLifecycle: 'trialing_day_1',
      usagePercentages: {
        messages_month: 20,
        channels: 25,
        seats: 40,
        connectors: 25,
        ai_tokens: 15,
      },
      blockedFeatures: {
        'channels.instagram': false,
        'bot.simulator': false,
        'analytics.export': false,
        'store.assistant': false,
      },
      serverTimeOffsetHours: 0,
      checkoutScenario: 'none',
      simulatedErrors: {
        error500: false,
        rateLimit429: false,
        latencyMs: 30,
      },
    };
    this.notify();
  }
}

export const mockDevState = new DevStateManager();
