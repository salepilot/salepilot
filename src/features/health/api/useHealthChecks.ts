import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiClient } from '@/shared/api';
import { HEALTH_CHECKS, type HealthCheckKey } from './health.constants';

export type HealthState =
  | { status: 'checking' }
  | { status: 'ok'; latencyMs: number }
  | { status: 'error'; latencyMs: number; requestId?: string };

export type HealthResults = Record<HealthCheckKey, HealthState>;

const initialResults = (): HealthResults => ({
  conversations: { status: 'checking' },
  channels: { status: 'checking' },
  billing: { status: 'checking' },
  bot: { status: 'checking' },
});

const runCheck = async (key: HealthCheckKey): Promise<HealthState> => {
  const startedAt = performance.now();
  const elapsed = () => Math.round(performance.now() - startedAt);
  try {
    switch (key) {
      case 'conversations':
        await apiClient.GET('/conversations', { params: { query: { limit: 1 } } });
        break;
      case 'channels':
        await apiClient.GET('/channels');
        break;
      case 'billing':
        await apiClient.GET('/billing/subscription');
        break;
      case 'bot':
        await apiClient.GET('/bot-config');
        break;
    }
    return { status: 'ok', latencyMs: elapsed() };
  } catch (error: unknown) {
    return {
      status: 'error',
      latencyMs: elapsed(),
      ...(error instanceof ApiError ? { requestId: error.requestId } : {}),
    };
  }
};

/** Lanza todas las comprobaciones y va publicando cada resultado cuando llega. */
const executeChecks = async (publish: (update: (current: HealthResults) => HealthResults) => void): Promise<void> => {
  await Promise.all(
    HEALTH_CHECKS.map(async (key) => {
      const result = await runCheck(key);
      publish((current) => ({ ...current, [key]: result }));
    }),
  );
};

/**
 * Comprobaciones reales desde el navegador: se llama a servicios de lectura del propio API y se mide
 * el tiempo de respuesta. No se muestran porcentajes de disponibilidad ni servicios que no se consultan.
 */
export const useHealthChecks = () => {
  const [results, setResults] = useState<HealthResults>(initialResults);
  const [isRunning, setIsRunning] = useState(true);
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);

  useEffect(() => {
    void executeChecks(setResults).then(() => {
      setIsRunning(false);
      setLastCheckedAt(new Date());
    });
  }, []);

  const rerun = useCallback(async () => {
    setIsRunning(true);
    setResults(initialResults());
    await executeChecks(setResults);
    setIsRunning(false);
    setLastCheckedAt(new Date());
  }, []);

  return { results, isRunning, lastCheckedAt, rerun };
};
