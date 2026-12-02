import React, { createContext, useContext, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { storePath } from '../navigation/storePaths';
import { isStorePreviewScrollbarsMessage } from '../storefront-theme/previewBridge';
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
 * Rutas que la vista previa no debe abrir: el editor sirve para mirar el diseño, no para pagar ni reservar.
 * El bloqueo se aplica aunque la persona llegue por un enlace o escriba la dirección.
 */
const BLOCKED_PREVIEW_PATHS = [storePath.checkout(''), storePath.order(''), storePath.booking(''), storePath.waitlist('')];

const isBlockedPreviewPath = (pathname: string): boolean =>
  BLOCKED_PREVIEW_PATHS.some((prefix) => pathname.startsWith(prefix.replace(/\/$/, '')));

/**
 * Permite navegar por la tienda dentro de la vista previa y devuelve al inicio si se intenta entrar a una
 * página de pago, pedido o reserva. El scroll y los enlaces de la tienda siguen funcionando con normalidad.
 */
export const PreviewNavigationGuard: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (isBlockedPreviewPath(location.pathname)) {
      navigate(storePath.home(), { replace: true });
    }
  }, [location.pathname, navigate]);

  return null;
};
