import type { ReactNode, Ref } from 'react';
import { useNavigate } from 'react-router-dom';
import { DetailHeader as DetailHeaderView } from '@salepilot/ui';
import { t } from '@/shared/i18n';

export interface DetailHeaderProps {
  /** Título de la ficha (`h1`): un sustantivo que nombra lo que se ve. */
  title: ReactNode;
  /** Ref del `h1` para llevarle el foco al cargar. */
  headingRef?: Ref<HTMLHeadingElement>;
  /** Destino del retorno: la URL del listado de origen (con su búsqueda, filtros y página) o la ruta padre de respaldo. */
  backTo: string;
  backLabel?: string;
  badges?: ReactNode;
  subtitle?: ReactNode;
  /** Acciones de la ficha: a la derecha desde `sm`, apiladas a ancho completo debajo. */
  actions?: ReactNode;
  /** Mientras carga: el retorno ya funciona y el título y el subtítulo son esqueletos con su tamaño final (sin saltos). */
  isLoading?: boolean;
}

/** Encabezado de fichas del Control Plane (vista en packages/ui, R10-CP-06): aquí se conectan el router y la etiqueta. */
export const DetailHeader = ({ backTo, backLabel, ...rest }: DetailHeaderProps) => {
  const navigate = useNavigate();
  return <DetailHeaderView {...rest} backLabel={backLabel ?? t('common.back')} onBack={() => navigate(backTo)} />;
};
