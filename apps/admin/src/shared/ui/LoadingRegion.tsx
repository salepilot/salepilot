import type { ReactNode } from 'react';
import { LoadingRegion as LoadingRegionView } from '@salepilot/ui';
import { t } from '@/shared/i18n';

/** Contenedor de carga de 1F (vista en packages/ui, R10-CP-06): aquí se inyecta «Cargando» del catálogo. */
export const LoadingRegion = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <LoadingRegionView label={t('common.loading')} className={className}>
    {children}
  </LoadingRegionView>
);
