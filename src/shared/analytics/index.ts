// Shared Analytics module
export interface AnalyticsEvent {
  eventName: string;
  payload?: Record<string, unknown> | undefined;
}

export function trackEvent(eventName: string, payload?: Record<string, unknown>): void {
  // Safe analytics facade
  void eventName;
  void payload;
}
