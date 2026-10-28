import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { t } from '@/shared/i18n';
import { MAIN_CONTENT_ID, MAIN_HEADING_SELECTOR, makeFocusable } from './focus.constants';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Inicio | SalePilot',
  '/conversations': 'Chats y Conversaciones | SalePilot',
  '/orders': 'Pedidos | SalePilot',
  '/catalog': 'Catálogo | SalePilot',
  '/leads': 'Contactos y Prospectos | SalePilot',
  '/contacts': 'Contactos y Prospectos | SalePilot',
  '/bots': 'Configuración de Bots | SalePilot',
  '/bot': 'Configuración del Bot | SalePilot',
  '/billing': 'Plan y Consumo | SalePilot',
  '/store-settings': 'Mi Tienda | SalePilot',
  '/reset-password': 'Restablecer Contraseña | SalePilot',
  '/accept-invitation': 'Aceptar Invitación | SalePilot',
  '/bots/config': 'Detalle del Bot | SalePilot',
  '/settings': 'Canales e Integraciones | SalePilot',
  '/channels': 'Canales e Integraciones | SalePilot',
  '/team': 'Gestión de Equipo | SalePilot',
  '/subscription': 'Suscripción y Plan | SalePilot',
  '/help': 'Centro de Ayuda | SalePilot',
  '/health': 'Estado del Sistema | SalePilot',
  '/ui': 'Design System | SalePilot',
  '/login': 'Iniciar Sesión | SalePilot',
  '/register': 'Registro de Cuenta | SalePilot',
  '/signup': 'Registro de Cuenta | SalePilot',
  '/acceso/metodos': 'Métodos de acceso | SalePilot',
  '/acceso/retorno': 'Acceso con Google | SalePilot',
  '/forgot-password': 'Recuperar Contraseña | SalePilot',
  '/terminos': 'Términos y Condiciones | SalePilot',
  '/privacidad': 'Política de Tratamiento de Datos | SalePilot',
  '/onboarding': 'Bienvenido a SalePilot | SalePilot',
  '/bienvenida': 'Bienvenida | SalePilot',
};

export function useRouteFocusAndTitle(
  customTitle?: string,
  focusRef?: React.RefObject<HTMLElement | null>
): { isOffline: boolean } {
  const location = useLocation();
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    // 1. Update document title
    const currentPath = location.pathname;
    const title = customTitle || ROUTE_TITLES[currentPath] || t('common.appName');
    document.title = title;

    // 2. Focus on provided ref or top H1 tag for screen reader accessibility on route changes
    const timer = setTimeout(() => {
      if (focusRef?.current) {
        makeFocusable(focusRef.current);
        focusRef.current.focus();
        return;
      }

      const h1Element = document.querySelector<HTMLHeadingElement>(MAIN_HEADING_SELECTOR);
      if (h1Element) {
        makeFocusable(h1Element);
        h1Element.focus();
      } else {
        const mainElement = document.getElementById(MAIN_CONTENT_ID);
        if (mainElement) {
          makeFocusable(mainElement);
          mainElement.focus();
        }
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [location.pathname, customTitle, focusRef]);

  return { isOffline };
}
