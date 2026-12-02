/* eslint-disable i18next/no-literal-string -- literales del protocolo SSE, no son textos de la interfaz */
import { z } from 'zod';
import { attemptTokenRefresh, getAccessToken, getBaseUrl } from '@/shared/api/client';
import { SSE_LAST_EVENT_HEADER, SSE_PATH } from './realtime.constants';
import { createSseParser, type SseFrame } from './sseParser';
import type { RealtimeClient, ConnectionStatus, RealtimeSubscriber, RealtimeMessage } from './types';

/** Un flujo que vivió menos que esto y se cerró no es un cierre limpio del servidor: se reconecta con espera creciente. */
const MIN_HEALTHY_STREAM_MS = 2000;

const payloadSchema = z.record(z.string(), z.unknown());

const parsePayload = (text: string): Record<string, unknown> | null => {
  try {
    const parsed = payloadSchema.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
};

/**
 * Canal en tiempo real del panel. Usa `fetch` y lee el cuerpo como flujo porque `EventSource` no permite enviar
 * cabeceras: la API exige `Authorization: Bearer` y reanuda con `Last-Event-ID`.
 */
export class SseRealtimeClient implements RealtimeClient {
  private controller: AbortController | null = null;
  private subscribers: Map<string, Set<RealtimeSubscriber>> = new Map();
  private statusListeners: Set<(status: ConnectionStatus) => void> = new Set();
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;
  private lastEventId: string | null = null;
  private _status: ConnectionStatus = 'disconnected';

  get status(): ConnectionStatus {
    return this._status;
  }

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
    if (this.controller || this.reconnectTimer !== null) return;
    this.setStatus('connecting');
    const controller = new AbortController();
    this.controller = controller;
    void this.listen(controller);
  }

  disconnect(): void {
    this.clearReconnectTimer();
    this.controller?.abort();
    this.controller = null;
    this.reconnectAttempts = 0;
    // Los identificadores son por negocio: la siguiente conexión puede ser de otro.
    this.lastEventId = null;
    this.setStatus('disconnected');
  }

  subscribe(type: string, handler: RealtimeSubscriber): () => void {
    const handlers = this.subscribers.get(type) ?? new Set<RealtimeSubscriber>();
    handlers.add(handler);
    this.subscribers.set(type, handlers);

    return () => {
      handlers.delete(handler);
      if (handlers.size === 0 && this.subscribers.get(type) === handlers) {
        this.subscribers.delete(type);
      }
    };
  }

  private open(signal: AbortSignal): Promise<Response> {
    const headers = new Headers({ Accept: 'text/event-stream' });
    const token = getAccessToken();
    if (token) headers.set('Authorization', `Bearer ${token}`);
    if (this.lastEventId) headers.set(SSE_LAST_EVENT_HEADER, this.lastEventId);
    return fetch(`${getBaseUrl()}${SSE_PATH}`, { headers, signal, credentials: 'include', cache: 'no-store' });
  }

  private async listen(controller: AbortController): Promise<void> {
    const { signal } = controller;
    // La vida del flujo se cuenta desde que se pide, no desde que llegan las cabeceras: un proxy que guarda la
    // respuesta (Netlify) entrega cabeceras y cuerpo juntos al cierre, y contarlo desde ahí lo tomaba por un fallo.
    const requestedAt = Date.now();
    try {
      let response = await this.open(signal);
      if (response.status === 401 && (await attemptTokenRefresh())) {
        response = await this.open(signal);
      }
      if (signal.aborted) return;
      // Sin token tras el intento de renovación la sesión terminó: no se insiste.
      if (response.status === 401 && !getAccessToken()) {
        this.disconnect();
        return;
      }
      if (!response.ok || !response.body) throw new Error('realtime_unavailable');

      this.reconnectAttempts = 0;
      this.setStatus('connected');
      await this.read(response.body, signal);
      // El servidor cierra el flujo de forma limpia al llegar a su vida máxima (o antes del corte de un proxy):
      // se reabre al instante con Last-Event-ID, sin pasar por «reconectando».
      if (!signal.aborted && this.controller === controller && Date.now() - requestedAt >= MIN_HEALTHY_STREAM_MS) {
        const next = new AbortController();
        this.controller = next;
        void this.listen(next);
        return;
      }
    } catch {
      // Cualquier corte se resuelve igual: reconectar con espera creciente.
    }
    if (signal.aborted || this.controller !== controller) return;
    this.controller = null;
    this.setStatus('reconnecting');
    this.scheduleReconnect();
  }

  private async read(body: ReadableStream<Uint8Array>, signal: AbortSignal): Promise<void> {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    const push = createSseParser((frame) => this.receive(frame));
    for (;;) {
      const { done, value } = await reader.read();
      if (done || signal.aborted) return;
      push(decoder.decode(value, { stream: true }));
    }
  }

  private receive(frame: SseFrame) {
    if (frame.id !== null) this.lastEventId = frame.id;
    const data = parsePayload(frame.data);
    if (!data) return;
    this.dispatch(frame.event, {
      event: frame.event,
      data,
      timestamp: new Date().toISOString(),
      ...(frame.id !== null ? { lastEventId: frame.id } : {}),
    });
  }

  private dispatch(type: string, msg: RealtimeMessage) {
    this.subscribers.get(type)?.forEach((handler) => handler(msg));
    this.subscribers.get('*')?.forEach((handler) => handler(msg));
  }

  private clearReconnectTimer() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private scheduleReconnect() {
    this.clearReconnectTimer();
    this.reconnectAttempts++;
    const baseDelay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
    const delayMs = baseDelay + Math.random() * 1000;

    this.reconnectTimer = window.setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delayMs);
  }
}
