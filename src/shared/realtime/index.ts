// Shared Realtime events module (SSE/WebSocket ports)
export interface RealtimeMessage<T = unknown> {
  event: string;
  data: T;
  timestamp: string;
}

export type RealtimeSubscriber<T = unknown> = (msg: RealtimeMessage<T>) => void;

export class RealtimeChannel {
  private subscribers: Set<RealtimeSubscriber> = new Set();

  subscribe(callback: RealtimeSubscriber): () => void {
    this.subscribers.add(callback);
    return () => {
      this.subscribers.delete(callback);
    };
  }

  emit(msg: RealtimeMessage): void {
    this.subscribers.forEach((cb) => {
      cb(msg);
    });
  }
}

export const realtimeHub = new RealtimeChannel();
