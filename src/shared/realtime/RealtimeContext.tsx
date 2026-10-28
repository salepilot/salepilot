import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { RealtimeClient, ConnectionStatus } from './types';
import { SseRealtimeClient } from './sseClient';
import { MockRealtimeClient } from './mockClient';
import { isMockingEnabled } from '@/shared/config/env';

type RealtimeContextType = {
  client: RealtimeClient;
  status: ConnectionStatus;
};

const RealtimeContext = createContext<RealtimeContextType | undefined>(undefined);

export const RealtimeProvider = ({ children }: { children: React.ReactNode }) => {
  const client = useMemo(() => {
    return isMockingEnabled ? new MockRealtimeClient() : new SseRealtimeClient();
  }, []);

  const [status, setStatus] = useState<ConnectionStatus>(client.status);

  useEffect(() => {
    client.connect();
    const interval = window.setInterval(() => {
      setStatus((current) => (client.status !== current ? client.status : current));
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

const MISSING_PROVIDER = 'useRealtime requiere RealtimeProvider';

export const useRealtime = () => {
  const context = useContext(RealtimeContext);
  if (!context) throw new Error(MISSING_PROVIDER);
  return context;
};
