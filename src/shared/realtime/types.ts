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
  /** Avisa en cuanto cambia el estado de la conexión; devuelve la función para dejar de escuchar. */
  onStatusChange(listener: (status: ConnectionStatus) => void): () => void;
}
