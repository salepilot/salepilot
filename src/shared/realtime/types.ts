export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected' | 'reconnecting';

export interface RealtimeMessage<T = unknown> {
  event: string;
  data: T;
  timestamp: string;
  lastEventId?: string;
}

export type RealtimeSubscriber<T = unknown> = (msg: RealtimeMessage<T>) => void;

export interface RealtimeClient {
  connect(): void;
  disconnect(): void;
  subscribe(type: string, handler: RealtimeSubscriber): () => void;
  status: ConnectionStatus;
}
