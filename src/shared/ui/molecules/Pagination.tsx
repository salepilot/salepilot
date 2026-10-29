import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '../atoms/IconButton';
import { Button } from '../atoms/Button';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  isLoading?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  mode?: 'pagination' | 'load-more';
  className?: string;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  onPageChange,
  isLoading = false,
  hasMore = false,
  onLoadMore,
  mode = 'pagination',
  className = '',
}) => {
  if (mode === 'load-more') {
    if (!hasMore && !isLoading) return null;
    return (
      <div className={`flex justify-center py-4 ${className}`}>
        <Button
          variant="secondary"
          size="md"
          isLoading={isLoading}
          disabled={!hasMore || isLoading}
          onClick={onLoadMore}
        >
          Cargar más
        </Button>
      </div>
    );
  }

  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label="Paginación"
      className={`flex items-center justify-between gap-2 py-4 ${className}`}
    >
      <div className="text-xs text-[var(--color-text-muted)]">
        Página {currentPage} de {totalPages}
      </div>
      <div className="flex items-center gap-1.5">
        <IconButton
          aria-label="Página anterior"
          variant="outline"
          size="sm"
          disabled={currentPage <= 1 || isLoading}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft className="w-4 h-4" />
        </IconButton>

        <IconButton
          aria-label="Página siguiente"
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages || isLoading}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <ChevronRight className="w-4 h-4" />
        </IconButton>
      </div>
    </nav>
  );
};
