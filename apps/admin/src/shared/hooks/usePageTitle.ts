import { useEffect } from 'react';
import { t } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n';

/** `document.title` propio por ruta: «Sección · SalePilot Control Plane». El foco al `h1` lo da `PageHeader`. */
export const usePageTitle = (pageKey: TranslationKey): void => {
  useEffect(() => {
    document.title = t('routeTitles.template', { page: t(pageKey), app: t('common.appName') });
  }, [pageKey]);
};
