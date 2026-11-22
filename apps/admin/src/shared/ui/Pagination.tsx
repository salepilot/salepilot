import { Pagination as PaginationView } from '@salepilot/ui';
import { t } from '@/shared/i18n';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Deshabilita los botones mientras llega la página pedida. */
  isBusy?: boolean;
}

/** Paginación anterior/siguiente (vista en packages/ui, R10-CP-06): aquí se inyectan los textos del catálogo. */
export const Pagination = ({ currentPage, totalPages, onPageChange, isBusy = false }: PaginationProps) => (
  <PaginationView
    currentPage={currentPage}
    totalPages={totalPages}
    onPageChange={onPageChange}
    isLoading={isBusy}
    labels={{
      navigation: t('listing.pagination'),
      pageOf: t('listing.pageOf', { current: currentPage, total: totalPages }),
      previous: t('listing.previousPage'),
      next: t('listing.nextPage'),
    }}
  />
);
