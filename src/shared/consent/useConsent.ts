import { useSyncExternalStore } from 'react';
import type { ConsentCategory, ConsentSnapshot } from './consent.types';
import { consentStore } from './consentStore';

export interface UseConsentResult extends ConsentSnapshot {
  /** `true` si la persona permitió esa categoría. «Necesarias» no pasa por aquí: siempre está activa. */
  isAllowed: (category: ConsentCategory) => boolean;
  acceptAll: () => void;
  rejectAll: () => void;
  save: typeof consentStore.save;
  openPreferences: () => void;
  closePreferences: () => void;
}

export const useConsent = (): UseConsentResult => {
  const snapshot = useSyncExternalStore(consentStore.subscribe, consentStore.getSnapshot, consentStore.getSnapshot);
  return {
    ...snapshot,
    isAllowed: (category) => snapshot.choices[category],
    acceptAll: consentStore.acceptAll,
    rejectAll: consentStore.rejectAll,
    save: consentStore.save,
    openPreferences: consentStore.openPreferences,
    closePreferences: consentStore.closePreferences,
  };
};
