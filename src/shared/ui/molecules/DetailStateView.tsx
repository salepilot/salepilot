import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { ApiError } from '@/shared/api/client';
import { DetailHeader } from './DetailHeader';
import type { HeaderHeadingLevel } from './PageHeader';
import { ErrorState } from './ErrorState';

export type DetailStateKind = 'error' | 'notFound' | 'forbidden';

/**
 * Distingue «no existe» de «falló»: solo un 404 (o la ausencia de dato sin error) es un no encontrado;
 * un fallo de red o del servidor se reintenta (404 distinto de error de red, ApiError.status).
 */
export const classifyDetailState = (error: unknown, hasData: boolean): DetailStateKind =>
  !hasData && (!error || (error instanceof ApiError && error.status === 404)) ? 'notFound' : 'error';

export interface DetailStateViewProps {
  state: DetailStateKind;
  /** Título de la pantalla (`h1`) propio de cada estado: un sustantivo, no repetido en el cuerpo. */
  title: string;
  /** Explicación del estado; la causa conocida de un error (403, 429, 5xx) conserva su texto. */
  message: string;
  /** Ruta padre de respaldo del retorno. */
  backFallback: string;
  backLabel?: string;
  /** Ref del `h1` para llevarle el foco. */
  headingRef?: React.Ref<HTMLHeadingElement>;
  /** Error de la consulta: de aquí salen el `requestId` y la causa. */
  error?: unknown;
  /** Reintento; solo se ofrece en `error` (un 404 o un sin permiso no mejoran reintentando). */
  onRetry?: () => void;
  /** Nivel del título (por defecto `h1`); otro nivel sirve para mostrarlo dentro de otra página (catálogo). */
  headingLevel?: HeaderHeadingLevel;
  className?: string;
}

/**
 * Estado de una ficha, alta o edición que no pudo mostrarse: error, no encontrado o sin permiso.
 * Siempre `DetailHeader` (retorno a la izquierda y `h1` con foco) y un `ErrorState` con `requestId`.
 * El servidor sigue decidiendo el acceso; esto solo explica y guía.
 */
export const DetailStateView: React.FC<DetailStateViewProps> = ({
  state,
  title,
  message,
  backFallback,
  backLabel,
  headingRef,
  error,
  onRetry,
  headingLevel,
  className = '',
}) => {
  const { t } = useTranslation();
  const stateTitle = state === 'notFound' ? t('errors.notFound') : state === 'forbidden' ? t('errors.forbidden') : undefined;
  return (
    <div className={`space-y-4 ${className}`}>
      <DetailHeader
        title={title}
        backFallback={backFallback}
        {...(backLabel ? { backLabel } : {})}
        {...(headingRef ? { headingRef } : {})}
        {...(headingLevel ? { headingLevel } : {})}
      />
      <ErrorState
        {...(stateTitle ? { title: stateTitle } : {})}
        message={message}
        error={error}
        {...(state === 'error' && onRetry ? { onRetry } : {})}
      />
    </div>
  );
};
