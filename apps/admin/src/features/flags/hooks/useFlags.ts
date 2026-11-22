import { useCallback } from 'react';
import { useCpQuery, type CpQueryState } from '@/shared/api';
import { useReasonAction, type ReasonActionState } from '@/shared/hooks';
import { fetchFlags, saveFlag, type FlagChange } from '../api/flagsApi';
import type { Flag, FlagList } from '../api/flagSchema';
import { FLAGS_QUERY_KEY, VERSION_CONFLICT_CODE } from '../lib/flags.constants';

/** Banderas sobre `useCpQuery`: UNA petición por carga o reintento, sin polling. */
export const useFlags = (enabled: boolean): CpQueryState<FlagList> => useCpQuery(FLAGS_QUERY_KEY, (signal) => fetchFlags(signal), enabled);

/** Cambiar una bandera con confirmación y motivo; al guardar sustituye la bandera en la lista sin recargarla. */
export const useFlagSave = (onSaved: (flag: Flag) => void): ReasonActionState<Flag, FlagChange> => {
  const run = useCallback((flag: Flag, change: FlagChange, reason: string, key: string) => saveFlag(flag.key, change, reason, flag.version, key), []);
  return useReasonAction(run, onSaved, VERSION_CONFLICT_CODE);
};
