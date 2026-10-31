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

  // La conexión la abre y la cierra el puente de sesión (`RealtimeSessionBridge`): en páginas
  // públicas sin sesión no se abre el SSE ni se entra en bucle de reconexión.
  useEffect(() => {
    const interval = window.setInterval(() => {
      setStatus((current) => (client.status !== current ? client.status : current));
    }, 1000);

    return () => {
      window.clearInterval(interval);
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
