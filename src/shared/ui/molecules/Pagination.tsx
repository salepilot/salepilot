import React from 'react';
import { Pagination as PaginationView } from '@salepilot/ui';
import { useTranslation } from '@/shared/i18n';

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

/** Paginación del panel: la vista vive en packages/ui (compartida con apps/admin, R10-CP-06); aquí van los textos. */
export const Pagination: React.FC<PaginationProps> = ({ currentPage, totalPages, ...rest }) => {
  const { t } = useTranslation();
  return (
    <PaginationView
      currentPage={currentPage}
      totalPages={totalPages}
      labels={{
        navigation: t('ui.pagination'),
        pageOf: t('ui.pageOf', { current: currentPage, total: totalPages }),
        previous: t('ui.previousPage'),
        next: t('ui.nextPage'),
        loadMore: t('ui.loadMore'),
      }}
      {...rest}
    />
  );
};
