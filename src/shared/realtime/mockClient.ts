import type { RealtimeClient, ConnectionStatus, RealtimeSubscriber, RealtimeMessage } from './types';

export class MockRealtimeClient implements RealtimeClient {
  private subscribers: Map<string, Set<RealtimeSubscriber>> = new Map();
  private _status: ConnectionStatus = 'connected';
  private intervalId: number | null = null;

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

  private setStatus(next: ConnectionStatus) {
    if (this._status === next) return;
    this._status = next;
    this.statusListeners.forEach((listener) => listener(next));
  }

  connect(): void {
    this.setStatus('connected');
    // Emit periodic mock messages or events for testing/development
    if (!this.intervalId) {
      this.intervalId = window.setInterval(() => {
        const events = [
          {
            event: 'conversation:message',
            data: {
              id: `msg_mock_${Date.now()}`,
              conversationId: 'conv_1001',
              senderType: 'client',
              text: 'Hola, ¿tienen disponibilidad de este producto en talla M?',
              createdAt: new Date().toISOString(),
            },
          },
          {
            event: 'order:created',
            data: {
              id: `ord_mock_${Date.now()}`,
              code: `PED-${Math.floor(1000 + Math.random() * 9000)}`,
              status: 'pending_confirmation',
              totalCop: 149000,
              createdAt: new Date().toISOString(),
            },
          },
          {
            event: 'order:status_changed',
            data: {
              orderId: 'ord_2001',
              orderNumber: 'PED-100001',
              contactId: 'con_5001',
              conversationId: 'conv_1001',
              kind: 'status_changed',
              orderStatus: 'preparing',
              paymentStatus: 'paid',
              occurredAt: new Date().toISOString(),
            },
          },
          {
            event: 'booking:updated',
            data: {
              bookingId: 'bk_seed_1',
              bookingNumber: 'RES-000001',
              contactId: 'con_5000',
              conversationId: null,
              kind: 'status_changed',
              status: 'confirmed',
              startsAt: new Date().toISOString(),
              occurredAt: new Date().toISOString(),
            },
          },
          {
            event: 'waitlist:updated',
            data: {
              waitlistId: 'wl_801',
              contactId: 'con_5001',
              conversationId: null,
              status: 'offered',
              startsAt: new Date().toISOString(),
              occurredAt: new Date().toISOString(),
            },
          },
        ];

        const randomEvent = events[Math.floor(Math.random() * events.length)]!;
        const msg: RealtimeMessage = {
          event: randomEvent.event,
          data: randomEvent.data,
          timestamp: new Date().toISOString(),
        };

        this.dispatch(randomEvent.event, msg);
      }, 20000); // Every 20 seconds in mock mode
    }
  }

  disconnect(): void {
    this.setStatus('disconnected');
    if (this.intervalId) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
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
}
