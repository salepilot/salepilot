import { useSyncExternalStore } from 'react';
import { isDevelopmentMode } from './env';

/**
 * Ambiente simulado desde el panel de desarrollo: permite comprobar en `npm run dev` cómo se ve la app
 * fuera de desarrollo sin recompilar. «Producción» oculta las herramientas de desarrollo; no cambia
 * permisos ni datos, que siguen decidiéndose en el servidor.
 */
export type DevEnvironmentPreview = 'development' | 'production';

const listeners = new Set<() => void>();
let preview: DevEnvironmentPreview = 'development';

export const getDevEnvironmentPreview = (): DevEnvironmentPreview => preview;

export const subscribeDevEnvironment = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const setDevEnvironmentPreview = (next: DevEnvironmentPreview): void => {
  if (preview === next) return;
  preview = next;
  listeners.forEach((listener) => listener());
};

/** Las opciones de desarrollo se ven solo en una compilación de desarrollo y con el ambiente simulado en «development». */
export const isDevEnvironmentActive = (): boolean => isDevelopmentMode && preview === 'development';

const getServerSnapshot = (): boolean => false;

/** `true` cuando la interfaz debe mostrar las opciones solo de desarrollo (incluye el ambiente simulado). */
export const useIsDevEnvironmentActive = (): boolean =>
  useSyncExternalStore(subscribeDevEnvironment, isDevEnvironmentActive, getServerSnapshot);

export const useDevEnvironmentPreview = (): DevEnvironmentPreview =>
  useSyncExternalStore(subscribeDevEnvironment, getDevEnvironmentPreview, () => 'development');
