export interface ApiGlobalEvents {
  unauthorized: { message?: string };
  forbidden: { message?: string; requestId?: string; path?: string };
  rate_limited: { retryAfterSeconds: number; message?: string };
  server_error: { status: number; message: string; requestId: string };
  subscription_updated: { state: string };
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
