import React, { useRef } from 'react';
import { useTranslation } from '@/shared/i18n';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';
import { StoreUnavailableState } from '@/shared/ui/commerce/organisms/StoreUnavailableState';

/**
 * Envoltorio de la tienda para el estado no disponible: la pantalla vive en el
 * Design System global y aquí solo se conectan el título y el foco de la ruta.
 */
export const StoreUnavailable: React.FC = () => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useRouteFocusAndTitle(t('storefront.unavailable.title'), headingRef);

  return <StoreUnavailableState headingRef={headingRef} />;
};
