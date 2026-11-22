import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../atoms/Button';
import { IconButton } from './IconButton';

/** Textos de la paginación, ya traducidos por la app. `pageOf` llega armado («Página 2 de 5»). */
export interface PaginationLabels {
  navigation: string;
  pageOf: string;
  previous: string;
  next: string;
  /** Solo en `mode="load-more"`. */
  loadMore?: string | undefined;
}

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  labels: PaginationLabels;
  /** Deshabilita los botones mientras llega la página pedida. */
  isLoading?: boolean | undefined;
  hasMore?: boolean | undefined;
  onLoadMore?: (() => void) | undefined;
  mode?: 'pagination' | 'load-more' | undefined;
  className?: string | undefined;
}

/**
 * Paginación anterior/siguiente con «Página N de M» (botones de solo icono de 44×44 con nombre accesible), o «Cargar más»
 * en `mode="load-more"`. No se muestra si hay una sola página.
 */
export const Pagination = ({
  currentPage,
  totalPages,
  onPageChange,
  labels,
  isLoading = false,
  hasMore = false,
  onLoadMore,
  mode = 'pagination',
  className = '',
}: PaginationProps) => {
  if (mode === 'load-more') {
    if (!hasMore && !isLoading) return null;
    return (
      <div className={`flex justify-center py-4 ${className}`}>
        <Button variant="secondary" size="md" isLoading={isLoading} disabled={!hasMore || isLoading} onClick={onLoadMore}>
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
          {labels.loadMore}
        </Button>
      </div>
    );
  }

  if (totalPages <= 1) return null;

  return (
    <nav aria-label={labels.navigation} className={`flex items-center justify-between gap-2 py-4 ${className}`}>
      <p className="text-xs text-[var(--color-text-muted)]">{labels.pageOf}</p>
      <div className="flex items-center gap-1.5">
        <IconButton
          aria-label={labels.previous}
          variant="outline"
          size="sm"
          disabled={currentPage <= 1 || isLoading}
          icon={<ChevronLeft className="h-4 w-4" aria-hidden="true" />}
          onClick={() => onPageChange(currentPage - 1)}
        />
        <IconButton
          aria-label={labels.next}
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages || isLoading}
          icon={<ChevronRight className="h-4 w-4" aria-hidden="true" />}
          onClick={() => onPageChange(currentPage + 1)}
        />
      </div>
    </nav>
  );
};
