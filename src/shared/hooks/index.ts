// Shared generic hooks
import { useEffect, useState } from 'react';

export function useDebounce<T>(value: T, delayMs: number): T {
  const [debouncedValue, setDebouncedValue] = useState<T>(value);

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedValue(value);
    }, delayMs);
    return () => {
      clearTimeout(handler);
    };
  }, [value, delayMs]);

  return debouncedValue;
}
export * from './useOnlineStatus';

export * from './useMediaQuery';
export * from './usePersistentSelection';
export * from './useTableSort';
export * from './useDismissedBanner';
export * from './useDragScroll';
export * from './useGridDensity';
export * from './useListViewMode';
export * from './useFitViewportHeight';
export * from './useDraftAutosave';
export * from './useDraftHistory';
