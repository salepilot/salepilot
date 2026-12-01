import { useEffect, useLayoutEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { t } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { authPath, panelPath } from '@/shared/navigation';
import { MAIN_CONTENT_ID, MAIN_HEADING_SELECTOR, makeFocusable } from './focus.constants';

/** Título de cada ruta: clave del catálogo i18n (routeTitles.*), indexada por la ruta absoluta. */
const ROUTE_TITLE_KEYS: Record<string, TranslationKey> = {
  [panelPath.root()]: 'routeTitles.home',
  [panelPath.dashboard()]: 'routeTitles.home',
  [panelPath.conversations()]: 'routeTitles.conversations',
  [panelPath.orders()]: 'routeTitles.orders',
  [panelPath.paymentIncidents()]: 'routeTitles.paymentIncidents',
  [panelPath.bookings()]: 'routeTitles.bookings',
  [panelPath.catalog()]: 'routeTitles.catalog',
  [panelPath.contacts()]: 'routeTitles.contacts',
  [panelPath.bot()]: 'routeTitles.bot',
  [panelPath.botConfig()]: 'routeTitles.botConfig',
  [panelPath.billing()]: 'routeTitles.billing',
  [panelPath.storeSettings()]: 'routeTitles.storeSettings',
  [panelPath.storeAppearance()]: 'routeTitles.storeAppearance',
  [panelPath.channels()]: 'routeTitles.channels',
  [panelPath.team()]: 'routeTitles.team',
  [panelPath.help()]: 'routeTitles.help',
  [panelPath.health()]: 'routeTitles.health',
  [panelPath.designSystem()]: 'routeTitles.designSystem',
  [panelPath.accessMethods()]: 'routeTitles.accessMethods',
  [panelPath.onboarding()]: 'routeTitles.onboarding',
  [panelPath.welcome()]: 'routeTitles.welcome',
  [authPath.login()]: 'routeTitles.login',
  [authPath.register()]: 'routeTitles.register',
  [authPath.signup()]: 'routeTitles.register',
  [authPath.forgotPassword()]: 'routeTitles.forgotPassword',
  [authPath.resetPassword()]: 'routeTitles.resetPassword',
  [authPath.acceptInvitation()]: 'routeTitles.acceptInvitation',
  [authPath.accessReturn()]: 'routeTitles.accessReturn',
  [authPath.terms()]: 'routeTitles.terms',
  [authPath.privacy()]: 'routeTitles.privacy',
  [authPath.legal()]: 'routeTitles.legal',
};

const routeTitle = (pathname: string): string | undefined => {
  const key = ROUTE_TITLE_KEYS[pathname];
  return key ? t('routeTitles.template', { page: t(key), app: t('common.appName') }) : undefined;
};

/** true si el foco está en un campo donde la persona escribe o elige (no en un enlace, botón o título). */
const isEditingField = (element: Element | null): boolean =>
  element instanceof HTMLInputElement ||
  element instanceof HTMLTextAreaElement ||
  element instanceof HTMLSelectElement ||
  (element instanceof HTMLElement && element.isContentEditable);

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

  // Una ruta sin título conocido (p. ej. una ficha) pone el nombre de la app antes de que su pantalla escriba el suyo:
  // los efectos de maquetación corren antes que los demás, así que no pisa el título de la ficha.
  useLayoutEffect(() => {
    if (!customTitle && !routeTitle(location.pathname)) document.title = t('common.appName');
  }, [location.pathname, customTitle]);

  useEffect(() => {
    // 1. Update document title
    const currentPath = location.pathname;
    const title = customTitle || routeTitle(currentPath);
    if (title) document.title = title;

    // 2. Focus on provided ref or top H1 tag for screen reader accessibility on route changes
    const timer = setTimeout(() => {
      if (focusRef?.current) {
        // Si el título cambia mientras la persona escribe (p. ej. llega el nombre del negocio), no se le quita el foco al campo.
        if (isEditingField(document.activeElement) && document.activeElement !== focusRef.current) return;
        makeFocusable(focusRef.current);
        focusRef.current.focus({ preventScroll: true });
        return;
      }

      const h1Element = document.querySelector<HTMLHeadingElement>(MAIN_HEADING_SELECTOR);
      if (h1Element) {
        // La pantalla ya movió el foco a un campo (por ejemplo, «Editar» desde la prueba): no se pisa.
        const mainElement = document.getElementById(MAIN_CONTENT_ID);
        const activeElement = document.activeElement;
        if (mainElement && activeElement && activeElement !== h1Element && mainElement.contains(activeElement)) {
          return;
        }
        makeFocusable(h1Element);
        h1Element.focus({ preventScroll: true });
      } else {
        const mainElement = document.getElementById(MAIN_CONTENT_ID);
        if (mainElement) {
          makeFocusable(mainElement);
          mainElement.focus({ preventScroll: true });
        }
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [location.pathname, customTitle, focusRef]);

  return { isOffline };
}
