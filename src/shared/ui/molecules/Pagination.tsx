import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { IconButton } from '../atoms/IconButton';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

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
  const { t } = useTranslation();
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
          {t('ui.loadMore')}
        </Button>
      </div>
    );
  }

  if (totalPages <= 1) return null;

  return (
    <nav
      aria-label={t('ui.pagination')}
      className={`flex items-center justify-between gap-2 py-4 ${className}`}
    >
      <div className="text-xs text-[var(--color-text-muted)]">
        {t('ui.pageOf', { current: currentPage, total: totalPages })}
      </div>
      <div className="flex items-center gap-1.5">
        <IconButton
          aria-label={t('ui.previousPage')}
          variant="outline"
          size="sm"
          disabled={currentPage <= 1 || isLoading}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <Icon name="ChevronLeft" size="sm" />
        </IconButton>

        <IconButton
          aria-label={t('ui.nextPage')}
          variant="outline"
          size="sm"
          disabled={currentPage >= totalPages || isLoading}
          onClick={() => onPageChange(currentPage + 1)}
        >
          <Icon name="ChevronRight" size="sm" />
        </IconButton>
      </div>
    </nav>
  );
};
