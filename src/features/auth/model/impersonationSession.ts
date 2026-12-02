import { useSyncExternalStore } from 'react';

/** Datos de la suplantación en curso, tal como los devuelve el canje. Solo en memoria: nada se guarda en el navegador. */
export interface ImpersonationInfo {
  id: string;
  mode: 'read_only' | 'read_write';
  expiresAt: string;
  /** Rol del Control Plane de quien actúa (solo el rol: nunca su nombre ni su identificador). */
  actorRole: string;
}

let current: ImpersonationInfo | null = null;
const listeners = new Set<() => void>();

export const getImpersonation = (): ImpersonationInfo | null => current;

export const setImpersonation = (info: ImpersonationInfo | null): void => {
  current = info;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export const useImpersonation = (): ImpersonationInfo | null => useSyncExternalStore(subscribe, getImpersonation, getImpersonation);
