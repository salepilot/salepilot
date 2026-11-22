import { useCallback, useRef, useState } from 'react';
import { ApiError, useCpQuery, type CpQueryState } from '@/shared/api';
import { useReasonAction, type ReasonActionState } from '@/shared/hooks';
import { fetchDraft, fetchVersions, publishDraft, rollbackTo, saveDraft } from '../api/designApi';
import type { DesignDraft, DesignTokens, DesignVersion, DesignVersionList } from '../api/designSchema';
import { DRAFT_QUERY_KEY, VERSION_CONFLICT_CODE, VERSIONS_QUERY_KEY } from '../lib/design.constants';

/** Historial sobre `useCpQuery`: UNA petición por carga o reintento, sin polling. */
export const useDesignVersions = (enabled: boolean): CpQueryState<DesignVersionList> =>
  useCpQuery(VERSIONS_QUERY_KEY, (signal) => fetchVersions(signal), enabled);

/** Borrador de la cuenta; `data === null` tras cargar significa «todavía no hay borrador». */
export const useDesignDraft = (enabled: boolean): CpQueryState<DesignDraft | null> =>
  useCpQuery<DesignDraft | null>(DRAFT_QUERY_KEY, (signal) => fetchDraft(signal), enabled);

export interface DraftSaveState {
  isSaving: boolean;
  error: unknown;
  saved: boolean;
  isConflict: boolean;
  isInvalid: boolean;
  save: (tokens: DesignTokens, version: number) => void;
  dismiss: () => void;
}

/** Guardar el borrador (también crearlo con versión 0): un envío en curso bloquea otro; el error conserva lo escrito. */
export const useDraftSave = (onSaved: (draft: DesignDraft) => void): DraftSaveState => {
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const inFlight = useRef(false);

  const save = useCallback(
    (tokens: DesignTokens, version: number): void => {
      if (inFlight.current) return;
      inFlight.current = true;
      setIsSaving(true);
      setError(null);
      setSaved(false);
      saveDraft(tokens, version)
        .then((draft) => {
          setSaved(true);
          onSaved(draft);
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
  const isConflict = error instanceof ApiError && error.status === 409 && error.code === VERSION_CONFLICT_CODE;
  const isInvalid = error instanceof ApiError && error.status === 422;
  return { isSaving, error, saved, isConflict, isInvalid, save, dismiss };
};

/** Publicar el borrador con nota: la clave de idempotencia es una por intento (la fija `useReasonAction`). */
export const usePublish = (onPublished: (version: DesignVersion) => void): ReasonActionState<DesignDraft, null> => {
  const run = useCallback((draft: DesignDraft, _payload: null, note: string, key: string) => publishDraft(note, draft.version, key), []);
  return useReasonAction(run, onPublished, VERSION_CONFLICT_CODE);
};

/** Volver a una versión anterior con motivo (acción crítica). */
export const useRollback = (onDone: (version: DesignVersion) => void): ReasonActionState<DesignVersion, null> => {
  const run = useCallback((version: DesignVersion, _payload: null, reason: string, key: string) => rollbackTo(version.id, reason, key), []);
  return useReasonAction(run, onDone, VERSION_CONFLICT_CODE);
};
