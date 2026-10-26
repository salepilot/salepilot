/**
 * Puerto de Analítica de Sesión 7B / 12B.
 * Sanitiza automáticamente cualquier dato personal (PII) por diseño.
 * No envía eventos a proveedores externos de terceros sin consentimiento explícito.
 */

export type AnalyticsEventName =
  | 'signup_started'
  | 'signup_completed'
  | 'email_verified'
  | 'onboarding_step_completed'
  | 'activation_reached'
  | 'trial_banner_viewed'
  | 'upgrade_cta_clicked'
  | 'checkout_started'
  | 'plan_changed'
  | 'trial_expired_viewed'
  | 'extension_requested'
  | 'trial_cancelled'
  | string;

export interface AnalyticsEvent {
  event: AnalyticsEventName;
  properties: Record<string, unknown>;
  timestamp: string;
}

export interface AnalyticsAdapter {
  track(event: AnalyticsEventName, properties?: Record<string, unknown>): void;
  identify(userId: string): void;
}

const SENSITIVE_KEYS = [
  'email',
  'password',
  'phone',
  'name',
  'fullname',
  'address',
  'token',
  'captchatoken',
  'message',
  'text',
  'card',
  'cvv',
];

export const sanitizeAnalyticsProperties = (props: Record<string, unknown> = {}): Record<string, unknown> => {
  const sanitized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    const lowerKey = key.toLowerCase();
    const isSensitive = SENSITIVE_KEYS.some((sensitive) => lowerKey.includes(sensitive));
    if (!isSensitive && value !== undefined) {
      sanitized[key] = value;
    }
  }
  return sanitized;
};

class MemoryAnalyticsAdapter implements AnalyticsAdapter {
  private eventsBuffer: AnalyticsEvent[] = [];
  private identifiedUserId: string | null = null;
  private hasUserConsent = false;

  setConsent(consent: boolean): void {
    this.hasUserConsent = consent;
  }

  getConsent(): boolean {
    return this.hasUserConsent;
  }

  track(event: AnalyticsEventName, properties: Record<string, unknown> = {}): void {
    const cleanProps = sanitizeAnalyticsProperties(properties);
    const entry: AnalyticsEvent = {
      event,
      properties: cleanProps,
      timestamp: new Date().toISOString(),
    };
    this.eventsBuffer.push(entry);

    // Limit buffer length
    if (this.eventsBuffer.length > 200) {
      this.eventsBuffer.shift();
    }
  }

  identify(userId: string): void {
    this.identifiedUserId = userId;
  }

  getEvents(): AnalyticsEvent[] {
    return [...this.eventsBuffer];
  }

  clear(): void {
    this.eventsBuffer = [];
    this.identifiedUserId = null;
  }
}

export const memoryAnalyticsAdapter = new MemoryAnalyticsAdapter();

export const analytics: AnalyticsAdapter & {
  getEvents: () => AnalyticsEvent[];
  clear: () => void;
  setConsent: (consent: boolean) => void;
  getConsent: () => boolean;
} = {
  track: (event, props) => memoryAnalyticsAdapter.track(event, props),
  identify: (userId) => memoryAnalyticsAdapter.identify(userId),
  getEvents: () => memoryAnalyticsAdapter.getEvents(),
  clear: () => memoryAnalyticsAdapter.clear(),
  setConsent: (consent) => memoryAnalyticsAdapter.setConsent(consent),
  getConsent: () => memoryAnalyticsAdapter.getConsent(),
};
