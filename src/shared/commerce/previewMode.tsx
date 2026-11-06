import React, { createContext, useContext, useEffect } from 'react';
import { isStorePreviewScrollbarsMessage } from '@/shared/storefront-theme';
import { PREVIEW_HIDE_SCROLLBARS_CLASS } from './previewMode.constants';

/**
 * Marca la tienda que se pinta dentro del editor de apariencia. La vista previa reutiliza las páginas reales,
 * pero no debe disparar analítica ni cargar extensiones de terceros.
 */
const PreviewModeContext = createContext(false);

export const PreviewModeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <PreviewModeContext.Provider value>{children}</PreviewModeContext.Provider>
);

export const usePreviewMode = (): boolean => useContext(PreviewModeContext);

export const usePreviewScrollbarMode = (trustedOrigin: string): void => {
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== trustedOrigin || event.source !== window.parent) return;
      if (!isStorePreviewScrollbarsMessage(event.data)) return;
      document.documentElement.classList.toggle(PREVIEW_HIDE_SCROLLBARS_CLASS, event.data.hidden);
    };

    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('message', onMessage);
      document.documentElement.classList.remove(PREVIEW_HIDE_SCROLLBARS_CLASS);
    };
  }, [trustedOrigin]);
};

/**
 * Capa que impide navegar o comprar dentro de la vista previa, pero no el scroll: la rueda se reenvía al
 * documento de forma explícita (la tienda real queda `inert`, así que ningún contenedor la recibe por sí solo).
 */
export const PreviewInteractionGuard: React.FC = () => {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      window.scrollBy({ top: event.deltaY, left: 0, behavior: 'instant' });
    };
    // No pasivo: hay que cancelar el desplazamiento nativo para no duplicarlo.
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);

  return <div ref={ref} aria-hidden="true" data-preview-interaction-guard="" className="fixed inset-0 z-[2147483647] touch-pan-y select-none" />;
};
