import React from 'react';
import { DetailHeader as DetailHeaderView } from '@salepilot/ui';
import { useTranslation } from '@/shared/i18n';
import { useBackNavigation } from '@/shared/navigation';
import type { HeaderHeadingLevel } from './PageHeader';

export interface DetailHeaderProps {
  /** Título de la pantalla (`h1`): un sustantivo que nombra lo que se ve. */
  title: React.ReactNode;
  /** Ref del `h1` para llevarle el foco al cargar. */
  headingRef?: React.Ref<HTMLHeadingElement>;
  /** Ruta padre de respaldo del botón de retorno. */
  backFallback: string;
  /** Etiqueta accesible del retorno; por defecto, «Volver». */
  backLabel?: string;
  /** Estados o marcas junto al título (insignias). */
  badges?: React.ReactNode;
  /** Línea de apoyo bajo el título. */
  subtitle?: React.ReactNode;
  /** Acciones de la pantalla: a la derecha desde `sm`, apiladas a ancho completo debajo. */
  actions?: React.ReactNode;
  /** Mientras carga la ficha: el retorno ya funciona y el título y el subtítulo son esqueletos con su tamaño final. */
  isLoading?: boolean;
  /** Nivel del título (por defecto `h1`); otro nivel sirve para mostrar el encabezado dentro de otra página. */
  headingLevel?: HeaderHeadingLevel;
  className?: string;
}

/**
 * Encabezado de ficha, alta y edición del panel. La vista vive en packages/ui (compartida con apps/admin, R10-CP-06);
 * aquí se conecta el retorno back-stack (pantalla anterior real o ruta padre de respaldo) y su etiqueta.
 */
export const DetailHeader: React.FC<DetailHeaderProps> = ({ backFallback, backLabel, ...rest }) => {
  const { t } = useTranslation();
  const { goBack } = useBackNavigation();
  return <DetailHeaderView {...rest} backLabel={backLabel ?? t('common.back')} onBack={() => goBack(backFallback)} />;
};
