import React from 'react';
import { LoadingRegion as LoadingRegionView } from '@salepilot/ui';
import { useTranslation } from '@/shared/i18n';

export interface LoadingRegionProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Contenedor de carga de 1F: UN `role="status"` con `aria-busy` y «Cargando» `sr-only` que envuelve los `Skeleton`
 * decorativos. La vista vive en packages/ui (compartida con apps/admin, R10-CP-06); aquí se inyecta el texto.
 */
export const LoadingRegion: React.FC<LoadingRegionProps> = ({ children, className = '' }) => {
  const { t } = useTranslation();
  return (
    <LoadingRegionView label={t('common.loading')} className={className}>
      {children}
    </LoadingRegionView>
  );
};
