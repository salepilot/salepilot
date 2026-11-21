import type { ReactNode, Ref } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon, IconButton, Skeleton } from '@salepilot/ui';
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

/**
 * Encabezado de fichas, altas y ediciones (patrón 1F): el retorno va siempre a la IZQUIERDA del título, en la misma
 * fila, y las acciones a la derecha. Una sola estructura para todas las fichas del Control Plane.
 */
export const DetailHeader = ({ title, headingRef, backTo, backLabel, badges, subtitle, actions, isLoading = false }: DetailHeaderProps) => {
  const navigate = useNavigate();
  return (
    <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 items-center gap-3">
        <IconButton
          aria-label={backLabel ?? t('common.back')}
          variant="outline"
          className="shrink-0"
          icon={<Icon name="ArrowLeft" size="sm" />}
          onClick={() => navigate(backTo)}
        />
        {isLoading ? (
          <div className="min-w-0 space-y-2">
            <Skeleton className="h-8 w-48 max-w-full rounded-xl" />
            <Skeleton className="h-4 w-64 max-w-full rounded-lg" />
          </div>
        ) : (
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 ref={headingRef} tabIndex={-1} className="break-words text-2xl font-bold text-[var(--color-text)] outline-none">
                {title}
              </h1>
              {badges}
            </div>
            {subtitle ? <p className="break-words text-sm text-[var(--color-text-muted)]">{subtitle}</p> : null}
          </div>
        )}
      </div>
      {!isLoading && actions ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div> : null}
    </div>
  );
};
