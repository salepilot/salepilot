import { CONSENT_STORAGE_KEY } from './consent.constants';
import type { ConsentRecord, ConsentStoragePort } from './consent.types';

/** Adaptador de `localStorage`. Si el navegador lo bloquea, la decisión vale solo para la visita. */
export const localConsentStorage: ConsentStoragePort = {
  read() {
    try {
      const raw = localStorage.getItem(CONSENT_STORAGE_KEY);
      return raw === null ? null : JSON.parse(raw);
    } catch {
      return null;
    }
  },
  write(record: ConsentRecord) {
    try {
      localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Sin almacenamiento: la decisión queda en memoria hasta cerrar la pestaña.
    }
  },
  subscribe(listener: () => void) {
    if (typeof window === 'undefined') {
      return () => { };
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === CONSENT_STORAGE_KEY) listener();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  },
};
