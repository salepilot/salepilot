import { getBaseUrl, getAccessToken } from '@/shared/api/client';
import { DEFAULT_EVENT, SSE_PARAMS } from './realtime.constants';
import type { RealtimeClient, ConnectionStatus, RealtimeSubscriber, RealtimeMessage } from './types';

export class SseRealtimeClient implements RealtimeClient {
  private eventSource: EventSource | null = null;
  private subscribers: Map<string, Set<RealtimeSubscriber>> = new Map();
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private lastEventId: string | null = null;
  private _status: ConnectionStatus = 'disconnected';
  private isExplicitlyClosed = false;

  get status(): ConnectionStatus {
    return this._status;
  }

  private statusListeners: Set<(status: ConnectionStatus) => void> = new Set();

  onStatusChange(listener: (status: ConnectionStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private setStatus(newStatus: ConnectionStatus) {
    if (this._status === newStatus) return;
    this._status = newStatus;
    this.statusListeners.forEach((listener) => listener(newStatus));
  }

  connect(): void {
    // Un `connect()` explícito vuelve a habilitar el canal tras un `disconnect()`.
    this.isExplicitlyClosed = false;
    if (this.eventSource) return;
    this.setStatus('connecting');

    const baseUrl = getBaseUrl();
    const token = getAccessToken();
    const url = new URL(`${baseUrl}/events`);
    if (token) {
      url.searchParams.set(SSE_PARAMS.token, token);
    }
    if (this.lastEventId) {
      url.searchParams.set(SSE_PARAMS.lastEventId, this.lastEventId);
    }

    try {
      this.eventSource = new EventSource(url.toString(), { withCredentials: true });

      this.eventSource.onopen = () => {
        this.reconnectAttempts = 0;
        this.setStatus('connected');
      };

      this.eventSource.onmessage = (event) => {
        try {
          if (event.lastEventId) {
            this.lastEventId = event.lastEventId;
          }
          const parsed = JSON.parse(event.data) as { event?: string; data?: unknown };
          const eventType = parsed.event || DEFAULT_EVENT;
          const msg: RealtimeMessage = {
            event: eventType,
            data: parsed.data ?? parsed,
            timestamp: new Date().toISOString(),
            ...(event.lastEventId ? { lastEventId: event.lastEventId } : {}),
          };
          this.dispatch(eventType, msg);
        } catch {
          // Ignore parsing errors
        }
      };

      this.eventSource.onerror = () => {
        this.setStatus('reconnecting');
        this.cleanup();
        this.scheduleReconnect();
      };
    } catch {
      this.setStatus('reconnecting');
      this.scheduleReconnect();
    }
  }

  disconnect(): void {
    this.isExplicitlyClosed = true;
    if (this.reconnectTimer) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.cleanup();
    this.setStatus('disconnected');
  }

  subscribe(type: string, handler: RealtimeSubscriber): () => void {
    if (!this.subscribers.has(type)) {
      this.subscribers.set(type, new Set());
    }
    this.subscribers.get(type)!.add(handler);

    return () => {
      const set = this.subscribers.get(type);
      if (set) {
        set.delete(handler);
        if (set.size === 0) {
          this.subscribers.delete(type);
        }
      }
    };
  }

  private dispatch(type: string, msg: RealtimeMessage) {
    const handlers = this.subscribers.get(type);
    if (handlers) {
      handlers.forEach((h) => h(msg));
    }
    const wildcard = this.subscribers.get('*');
    if (wildcard) {
      wildcard.forEach((h) => h(msg));
    }
  }

  private scheduleReconnect() {
    if (this.isExplicitlyClosed || this.reconnectTimer) return;
    this.reconnectAttempts++;
    const baseDelay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    const jitter = Math.random() * 1000;
    const delayMs = baseDelay + jitter;

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delayMs);
  }

  private cleanup() {
    if (this.eventSource) {
      this.eventSource.onopen = null;
      this.eventSource.onmessage = null;
      this.eventSource.onerror = null;
      this.eventSource.close();
      this.eventSource = null;
    }
  }
}
