import { useCallback, useRef, useState } from 'react';
import { useCpQuery, type CpQueryState } from '@/shared/api';
import { fetchHealth, fetchScenarios, saveScenarios } from '../api/sandboxApi';
import type { SandboxHealth, SandboxScenarios } from '../api/sandboxSchema';
import { HEALTH_QUERY_KEY, SCENARIOS_QUERY_KEY } from '../lib/sandbox.constants';

export const useSandboxHealth = (enabled: boolean): CpQueryState<SandboxHealth> => useCpQuery(HEALTH_QUERY_KEY, (signal) => fetchHealth(signal), enabled);

export const useScenarios = (enabled: boolean): CpQueryState<SandboxScenarios> => useCpQuery(SCENARIOS_QUERY_KEY, (signal) => fetchScenarios(signal), enabled);

export interface ScenariosSaveState {
  isSaving: boolean;
  error: unknown;
  saved: boolean;
  save: (scenarios: SandboxScenarios) => void;
  dismiss: () => void;
}

/** Guardar los escenarios: un envío en curso bloquea otro; el éxito se anuncia y el error conserva lo escrito. */
export const useScenariosSave = (onSaved: (scenarios: SandboxScenarios) => void): ScenariosSaveState => {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const inFlight = useRef(false);

  const save = useCallback(
    (scenarios: SandboxScenarios): void => {
      if (inFlight.current) return;
      inFlight.current = true;
      setIsSaving(true);
      setError(null);
      setSaved(false);
      saveScenarios(scenarios)
        .then((result) => {
          setSaved(true);
          onSaved(result);
        })
        .catch((failure: unknown) => setError(failure))
        .finally(() => {
          inFlight.current = false;
          setIsSaving(false);
        });
    },
    [onSaved],
  );
  const dismiss = useCallback((): void => {
    setSaved(false);
    setError(null);
  }, []);
  return { isSaving, error, saved, save, dismiss };
};
