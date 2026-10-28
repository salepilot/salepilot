import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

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
  '/verify-email': 'Verificación de Correo | SalePilot',
  '/forgot-password': 'Recuperar Contraseña | SalePilot',
  '/terminos': 'Términos y Condiciones | SalePilot',
  '/privacidad': 'Política de Tratamiento de Datos | SalePilot',
  '/onboarding': 'Bienvenido a SalePilot | SalePilot',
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
    const title = customTitle || ROUTE_TITLES[currentPath] || 'SalePilot | Panel de Ventas Bot';
    document.title = title;

    // 2. Focus on provided ref or top H1 tag for screen reader accessibility on route changes
    const timer = setTimeout(() => {
      if (focusRef?.current) {
        if (!focusRef.current.getAttribute('tabindex')) {
          focusRef.current.setAttribute('tabindex', '-1');
        }
        focusRef.current.focus();
        return;
      }

      const h1Element = document.querySelector<HTMLHeadingElement>('main h1, #main-content h1, h1');
      if (h1Element) {
        if (!h1Element.getAttribute('tabindex')) {
          h1Element.setAttribute('tabindex', '-1');
        }
        h1Element.focus();
      } else {
        const mainElement = document.getElementById('main-content');
        if (mainElement) {
          if (!mainElement.getAttribute('tabindex')) {
            mainElement.setAttribute('tabindex', '-1');
          }
          mainElement.focus();
        }
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [location.pathname, customTitle, focusRef]);

  return { isOffline };
}
