import { useEffect } from 'react';
import { t } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n';

/** `document.title` propio por ruta: «Sección · SalePilot Control Plane». El foco al `h1` lo da `PageHeader`. */
export const usePageTitle = (pageKey: TranslationKey): void => {
  useEffect(() => {
    document.title = t('routeTitles.template', { page: t(pageKey), app: t('common.appName') });
  }, [pageKey]);
};

/**
 * Título de una ruta dinámica (la ficha de un negocio): «Nombre · Negocios · SalePilot Control Plane». `page` ya viene
 * armado por la pantalla (nombre y sección); mientras carga, la pantalla pasa solo la sección.
 */
export const useDynamicPageTitle = (page: string): void => {
  useEffect(() => {
    document.title = t('routeTitles.template', { page, app: t('common.appName') });
  }, [page]);
};
