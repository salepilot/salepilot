import React from 'react';
import { ListToolbar as ListToolbarView } from '@salepilot/ui';
import { useTranslation } from '@/shared/i18n';

export interface ListToolbarProps {
  /** Contador honesto del listado («Mostrando N»); se anuncia a lectores de pantalla al cambiar. */
  summary: React.ReactNode;
  /** Controles de la lista a la derecha: vista y columnas (`ViewModeToggle`), privacidad, acciones en bloque. */
  children?: React.ReactNode;
  /** Mientras carga, el contador dice «Cargando…» en lugar de una cifra falsa («Mostrando 0»). */
  isLoading?: boolean;
  className?: string;
}

/**
 * Barra bajo los filtros de un listado del panel (pedidos, contactos, catálogo, conversaciones y canales del bot). La
 * vista vive en packages/ui (compartida con apps/admin, R10-CP-06); aquí se inyecta el texto de carga.
 */
export const ListToolbar: React.FC<ListToolbarProps> = ({ summary, children, isLoading = false, className = '' }) => {
  const { t } = useTranslation();
  return (
    <ListToolbarView summary={summary} isLoading={isLoading} loadingLabel={t('common.loading')} className={className}>
      {children}
    </ListToolbarView>
  );
};
