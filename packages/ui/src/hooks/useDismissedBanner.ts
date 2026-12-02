import { useCallback, useSyncExternalStore } from 'react';

/**
 * Cierres de aviso para la sesión del panel. Viven solo en memoria: sobreviven a la navegación
 * y a los remontajes, no se escriben en el navegador y se borran al cerrar sesión.
 */
export const BANNER_IDS = {
  freePlan: 'trial-free-plan',
  scheduledCancellation: 'account-scheduled-cancellation',
  scheduledCancellationUrgent: 'account-scheduled-cancellation-urgent',
  canceledGrace: 'account-canceled-grace',
  canceledGraceUrgent: 'account-canceled-grace-urgent',
} as const;
export type BannerId = (typeof BANNER_IDS)[keyof typeof BANNER_IDS];

let dismissed: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const resetDismissedBanners = (): void => {
  if (dismissed.size === 0) return;
  dismissed = new Set();
  emit();
};

export const useDismissedBanner = (bannerId: BannerId): readonly [boolean, () => void] => {
  const isDismissed = useSyncExternalStore(subscribe, () => dismissed.has(bannerId));
  const dismiss = useCallback(() => {
    if (dismissed.has(bannerId)) return;
    dismissed = new Set(dismissed).add(bannerId);
    emit();
  }, [bannerId]);
  return [isDismissed, dismiss] as const;
};
