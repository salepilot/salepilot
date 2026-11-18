import React, { createContext, useContext, useEffect, useMemo, useSyncExternalStore } from 'react';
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

  // El estado se lee del cliente en cada cambio (sin sondeo): un valor viejo mostraba «Sin conexión»
  // durante un instante al llegar al panel tras iniciar sesión.
  const status = useSyncExternalStore(
    (onChange) => client.onStatusChange(onChange),
    () => client.status,
  );

  // La conexión la abre y la cierra el puente de sesión (`RealtimeSessionBridge`): en páginas
  // públicas sin sesión no se abre el SSE ni se entra en bucle de reconexión.
  useEffect(() => () => client.disconnect(), [client]);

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
