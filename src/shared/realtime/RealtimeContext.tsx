import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { RealtimeClient, ConnectionStatus } from './types';
import { SseRealtimeClient } from './sseClient';
import { MockRealtimeClient } from './mockClient';

type RealtimeContextType = {
  client: RealtimeClient;
  status: ConnectionStatus;
};

const RealtimeContext = createContext<RealtimeContextType | undefined>(undefined);

export const RealtimeProvider = ({ children }: { children: React.ReactNode }) => {
  const client = useMemo(() => {
    const useMock = import.meta.env.VITE_API_MOCKING === 'true' || typeof window !== 'undefined' && window.location.hostname === 'localhost';
    return useMock ? new MockRealtimeClient() : new SseRealtimeClient();
  }, []);

  const [status, setStatus] = useState<ConnectionStatus>(client.status);

  useEffect(() => {
    client.connect();
    const interval = window.setInterval(() => {
      if (client.status !== status) {
        setStatus(client.status);
      }
    }, 1000);

    // Pause connection when tab hidden for a while, reconcile on return
    let hiddenTimer: number | null = null;
    const handleVisibilityChange = () => {
      if (document.hidden) {
        hiddenTimer = window.setTimeout(() => {
          client.disconnect();
        }, 60000); // 1 minute hidden
      } else {
        if (hiddenTimer) {
          window.clearTimeout(hiddenTimer);
          hiddenTimer = null;
        }
        client.connect();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(interval);
      if (hiddenTimer) window.clearTimeout(hiddenTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      client.disconnect();
    };
  }, [client]);

  return (
    <RealtimeContext.Provider value={{ client, status }}>
      {children}
    </RealtimeContext.Provider>
  );
};

export const useRealtime = () => {
  const context = useContext(RealtimeContext);
  if (!context) throw new Error('useRealtime must be used within RealtimeProvider');
  return context;
};
