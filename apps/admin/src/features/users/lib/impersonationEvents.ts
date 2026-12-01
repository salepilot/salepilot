/** Aviso interno para que el banner de suplantación vuelva a leer el estado del servidor tras iniciar o terminar una. */
const EVENT_NAME = 'cp:impersonation-changed';

export const notifyImpersonationChanged = (): void => {
  window.dispatchEvent(new Event(EVENT_NAME));
};

export const onImpersonationChanged = (listener: () => void): (() => void) => {
  window.addEventListener(EVENT_NAME, listener);
  return () => window.removeEventListener(EVENT_NAME, listener);
};
