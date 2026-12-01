import React, { useRef } from 'react';
import { useTranslation } from '@/shared/i18n';
import { useRouteFocusAndTitle } from '@/shared/hooks/useRouteFocusAndTitle';
import { StoreUnavailableState, type StoreSuspendedSeller } from '@/shared/ui/commerce/organisms/StoreUnavailableState';

/**
 * Envoltorio de la tienda para el estado no disponible: la pantalla vive en el
 * Design System global y aquí solo se conectan el título y el foco de la ruta.
 */
export const StoreUnavailable: React.FC<{ seller?: StoreSuspendedSeller }> = ({ seller }) => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useRouteFocusAndTitle(t(seller ? 'storefront.suspended.title' : 'storefront.unavailable.title'), headingRef);

  return <StoreUnavailableState headingRef={headingRef} {...(seller ? { seller } : {})} />;
};
