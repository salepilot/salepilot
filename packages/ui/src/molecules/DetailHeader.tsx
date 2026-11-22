import type { ReactNode, Ref } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Skeleton } from '../atoms/Skeleton';
import { IconButton } from './IconButton';
import type { HeaderHeadingLevel } from './PageHeader';

export interface DetailHeaderProps {
  /** Título de la pantalla (`h1`): un sustantivo que nombra lo que se ve. */
  title: ReactNode;
  /** Ref del título para llevarle el foco al cargar. */
  headingRef?: Ref<HTMLHeadingElement> | undefined;
  /** Retorno: la app decide a dónde (historial interno o ruta padre de respaldo). No depende del router. */
  onBack: () => void;
  /** Etiqueta accesible del retorno, ya traducida («Volver» o una más descriptiva). */
  backLabel: string;
  /** Estados o marcas junto al título (insignias). */
  badges?: ReactNode;
  /** Línea de apoyo bajo el título. */
  subtitle?: ReactNode;
  /** Acciones de la pantalla: a la derecha desde `sm`, apiladas a ancho completo debajo. */
  actions?: ReactNode;
  /** Mientras carga: el retorno ya funciona y el título y el subtítulo son esqueletos con su tamaño final (sin saltos). */
  isLoading?: boolean | undefined;
  /** Nivel del título (por defecto `h1`); otro nivel sirve para mostrar el encabezado dentro de otra página. */
  headingLevel?: HeaderHeadingLevel | undefined;
  className?: string | undefined;
}

/**
 * Encabezado de ficha, alta y edición (patrón 1F, Page-level Master-Detail): el retorno va siempre a la IZQUIERDA del
 * título, en la misma fila, y las acciones a la derecha. Una sola estructura para el panel y el Control Plane.
 */
export const DetailHeader = ({
  title,
  headingRef,
  onBack,
  backLabel,
  badges,
  subtitle,
  actions,
  isLoading = false,
  headingLevel = 'h1',
  className = '',
}: DetailHeaderProps) => {
  const Heading = headingLevel;
  return (
    <div className={`flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center ${className}`}>
      <div className="flex min-w-0 items-center gap-3">
        <IconButton
          aria-label={backLabel}
          variant="outline"
          className="shrink-0"
          icon={<ArrowLeft size={18} strokeWidth={1.75} aria-hidden="true" />}
          onClick={onBack}
        />
        {isLoading ? (
          <div className="min-w-0 space-y-2">
            <Skeleton className="h-8 w-48 max-w-full rounded-xl" />
            <Skeleton className="h-4 w-64 max-w-full rounded-lg" />
          </div>
        ) : (
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Heading ref={headingRef} tabIndex={-1} className="break-words text-2xl font-bold text-[var(--color-text)] outline-none">
                {title}
              </Heading>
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
