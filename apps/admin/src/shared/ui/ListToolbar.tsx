import type { ReactNode } from 'react';
import { ListToolbar as ListToolbarView } from '@salepilot/ui';
import { t } from '@/shared/i18n';

export interface ListToolbarProps {
  /** Contador honesto del listado («Mostrando N»); se anuncia a lectores de pantalla al cambiar. */
  summary: ReactNode;
  /** Controles de la lista a la derecha (indicador de recarga, vista). */
  children?: ReactNode;
  /** Mientras carga por primera vez, el contador dice «Cargando…» en lugar de una cifra falsa («Mostrando 0»). */
  isLoading?: boolean;
}

/** Barra bajo los filtros de un listado (vista en packages/ui, R10-CP-06): aquí se inyecta el texto de carga. */
export const ListToolbar = ({ summary, children, isLoading = false }: ListToolbarProps) => (
  <ListToolbarView summary={summary} isLoading={isLoading} loadingLabel={t('listing.loadingCount')}>
    {children}
  </ListToolbarView>
);
