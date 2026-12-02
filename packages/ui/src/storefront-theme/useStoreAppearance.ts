import { useLayoutEffect, type RefObject } from 'react';
import type { StoreAppearance } from './appearance.constants';
import { applyAppearance, clearAppearance } from './applyAppearance';

/** Aplica `appearance` al elemento de `ref` mientras esté montado y lo limpia al desmontar o cambiar. */
export const useStoreAppearance = (ref: RefObject<HTMLElement | null>, appearance: StoreAppearance): void => {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    applyAppearance(element, appearance);
    return () => clearAppearance(element);
  }, [ref, appearance]);
};
