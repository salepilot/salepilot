/* eslint-disable @typescript-eslint/no-explicit-any */
export interface PaymentRequiredDetails {
  code?: string;
  message?: string;
  requestId?: string;
  details?: {
    feature?: string;
    requiredPlan?: string;
    currentPlan?: string;
    metric?: string;
    limit?: number;
    current?: number;
    [key: string]: unknown;
  };
}

export interface ApiGlobalEvents {
  unauthorized: { message?: string };
  /** El servidor rechazó renovar la sesión: hay que cerrarla y limpiar los datos en memoria. */
  session_expired: Record<string, never>;
  forbidden: { message?: string; requestId?: string; path?: string };
  /** El negocio está suspendido por la plataforma (403 `account_not_operational`): el panel muestra su pantalla propia. */
  account_not_operational: { requestId?: string };
  rate_limited: { retryAfterSeconds: number; message?: string };
  server_error: { status: number; message: string; requestId: string };
  maintenance: { requestId?: string; retryAfterSeconds?: number };
  subscription_updated: { state: string };
  payment_required: PaymentRequiredDetails;
}

type GenericCallback = (data: any) => void;

class ApiEventEmitter {
  private listeners: Record<string, GenericCallback[]> = {};

  on<K extends keyof ApiGlobalEvents>(event: K, callback: (data: ApiGlobalEvents[K]) => void): () => void {
    const list = this.listeners[event] ?? [];
    list.push(callback as GenericCallback);
    this.listeners[event] = list;
    return () => {
      this.off(event, callback);
    };
  }

  off<K extends keyof ApiGlobalEvents>(event: K, callback: (data: ApiGlobalEvents[K]) => void): void {
    const list = this.listeners[event];
    if (list) {
      this.listeners[event] = list.filter((cb) => cb !== (callback as GenericCallback));
    }
  }

  emit<K extends keyof ApiGlobalEvents>(event: K, data: ApiGlobalEvents[K]): void {
    const list = this.listeners[event];
    if (list) {
      list.forEach((cb) => {
        try {
          cb(data);
        } catch {
          // ignore error inside listener
        }
      });
    }
  }
}

export const apiEvents = new ApiEventEmitter();
