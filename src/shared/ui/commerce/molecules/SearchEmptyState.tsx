import React from 'react';
import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { Button } from '../../atoms/Button';
import { Icon } from '../../atoms/Icon';
import { storePath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';

interface SearchEmptyStateProps {
  query: string;
  /** Corrección sugerida por el servidor cuando no hubo resultados. */
  didYouMean?: string | null;
  onClearFilters: () => void;
  onGoHome: () => void;
}

/**
 * Estado vacío de búsqueda: explica qué pasó, ofrece la corrección del servidor y
 * dos salidas (limpiar filtros o volver al inicio). No inventa resultados.
 */
export const SearchEmptyState: React.FC<SearchEmptyStateProps> = ({
  query,
  didYouMean,
  onClearFilters,
  onGoHome,
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col items-center justify-center py-16 text-center gap-6 border border-[var(--color-border)] rounded-3xl bg-[var(--color-surface-subtle)] p-8">
      <Icon icon={SearchX} size="xl" variant="muted" aria-hidden="true" />
      <div className="space-y-2">
        <h2 className="text-xl font-bold text-[var(--color-text)]">
          {t('storefront.catalog.searchEmptyTitle', { q: query })}
        </h2>
        <p className="text-sm text-[var(--color-text-muted)] max-w-md mx-auto">
          {t('storefront.catalog.searchEmptyHint')}
        </p>
        {didYouMean && (
          <p className="text-base">
            <Link
              to={storePath.search(didYouMean)}
              className="inline-flex min-h-11 items-center font-semibold underline text-[var(--color-primary)] rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              {t('storefront.search.didYouMean', { term: didYouMean })}
            </Link>
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-4 justify-center">
        <Button variant="primary" onClick={onClearFilters}>
          {t('storefront.catalog.clearFilters')}
        </Button>
        <Button variant="outline" onClick={onGoHome}>
          {t('storefront.catalog.goHome')}
        </Button>
      </div>
    </div>
  );
};
