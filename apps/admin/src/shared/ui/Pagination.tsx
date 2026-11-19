import { Icon, IconButton } from '@salepilot/ui';
import { t } from '@/shared/i18n';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Deshabilita los botones mientras llega la página pedida. */
  isBusy?: boolean;
}

/** Paginación anterior/siguiente con «Página N de M»; no se muestra si hay una sola página. */
export const Pagination = ({ currentPage, totalPages, onPageChange, isBusy = false }: PaginationProps) => {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={t('listing.pagination')} className="flex items-center justify-between gap-2 py-2">
      <p className="text-xs text-[var(--color-text-muted)]">{t('listing.pageOf', { current: currentPage, total: totalPages })}</p>
      <div className="flex items-center gap-1.5">
        <IconButton
          aria-label={t('listing.previousPage')}
          variant="outline"
          size="sm"
          disabled={currentPage <= 1 || isBusy}
          icon={<Icon name="ChevronLeft" size="sm" />}
          onClick={() => onPageChange(currentPage - 1)}
        />
        <IconButton
          aria-label={t('listing.nextPage')}
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages || isBusy}
          icon={<Icon name="ChevronRight" size="sm" />}
          onClick={() => onPageChange(currentPage + 1)}
        />
      </div>
    </nav>
  );
};
