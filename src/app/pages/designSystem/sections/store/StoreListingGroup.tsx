import React, { useState } from 'react';
import { useToast } from '@/shared/ui';
import { FilterChip } from '@/shared/ui/commerce/atoms';
import { Breadcrumbs, SearchEmptyState } from '@/shared/ui/commerce/molecules';
import { FiltersPanel } from '@/shared/ui/commerce/organisms/FiltersPanel';
import { ProductCard } from '@/shared/ui/commerce/organisms/ProductCard';
import { ProductGrid } from '@/shared/ui/commerce/organisms/ProductGrid';
import { ResultStates } from '@/shared/ui/commerce/organisms/ResultStates';
import { SortSelect } from '@/shared/ui/commerce/organisms/SortSelect';
import { CatalogListingLayout } from '@/shared/ui/commerce/templates/CatalogListingLayout';
import { useTranslation } from '@/shared/i18n';
import { DS_COMPONENT_TITLES, DS_BREADCRUMBS, DS_LAYERS, DS_SAMPLE, SORT_DEMO } from '../../../designSystemShowcase.constants';
import { DS_SAMPLE_FACETS, DS_SAMPLE_INITIAL_SORT } from '../../organismSamples.constants';
import { DS_SAMPLE_PRODUCTS } from '../../storeSamples.constants';
import { DsBlock, DsGroup, DsSample } from '../../DsBlock';

/** Categoría y búsqueda: cómo se recorre el catálogo. */
export const StoreListingGroup: React.FC = () => {
  const { t } = useTranslation();
  const { showInfo } = useToast();
  const [sort, setSort] = useState<string>(DS_SAMPLE_INITIAL_SORT);
  const [filters, setFilters] = useState<Record<string, string[]>>({});
  const product = DS_SAMPLE_PRODUCTS[0];

  const toggleFilter = (key: string, value: string) =>
    setFilters((current) => {
      const active = current[key] ?? [];
      const next = active.includes(value) ? active.filter((item) => item !== value) : [...active, value];
      return { ...current, [key]: next };
    });
  const activeFilters = Object.fromEntries(Object.entries(filters).filter(([, values]) => values.length > 0));

  return (
    <DsGroup id="store-listing" title={t('designSystem.store.listing.title')} description={t('designSystem.store.listing.description')}>
      <DsBlock title={t('designSystem.storeSamples.gridTitle')} description={t('designSystem.storeSamples.gridDescription')} layers={[DS_LAYERS.organism]}>
        <ProductGrid products={DS_SAMPLE_PRODUCTS} />
        {product && (
          <DsSample title={t('designSystem.samples.commerce.productCard')}>
            <div className="max-w-xs">
              <ProductCard product={product} />
            </div>
          </DsSample>
        )}
      </DsBlock>

      <DsBlock title={t('designSystem.organismSamples.filtersTitle')} description={t('designSystem.organismSamples.filtersDescription')} layers={[DS_LAYERS.atom, DS_LAYERS.organism]}>
        <SortSelect value={sort} onChange={setSort} />
        <div className="flex">
          <FiltersPanel
            facets={DS_SAMPLE_FACETS}
            activeFilters={activeFilters}
            onFilterChange={toggleFilter}
            onClearFilters={() => setFilters({})}
            isOpen={false}
            onClose={() => undefined}
            resultsCount={24}
          />
        </div>
        <DsSample title={DS_COMPONENT_TITLES.filterChip}>
          <div className="flex flex-wrap items-center gap-2">
            <FilterChip label={t('designSystem.commerce.filterSize')} onRemove={() => showInfo(t('designSystem.commerce.filterRemoved'))} />
            <FilterChip label={t('designSystem.commerce.filterAvailable')} onRemove={() => showInfo(t('designSystem.commerce.filterRemoved'))} />
          </div>
        </DsSample>
      </DsBlock>

      <DsBlock title={DS_COMPONENT_TITLES.catalogListing} description={t('designSystem.commerce.listingDescription')} layers={[DS_LAYERS.template]}>
        <CatalogListingLayout
          title={t('designSystem.commerce.listingTitle')}
          breadcrumb={<Breadcrumbs items={DS_BREADCRUMBS} />}
          loadingLabel={t('designSystem.commerce.listingLoading')}
          errorTitle={t('designSystem.commerce.listingError')}
          products={[]}
          facets={[]}
          isLoading={false}
          error={null}
          hasNextPage={false}
          isFetchingNextPage={false}
          onRetry={() => undefined}
          onLoadMore={() => undefined}
          sort={SORT_DEMO}
          onSortChange={() => undefined}
          activeFilters={{}}
          onFilterChange={() => undefined}
          onClearFilters={() => undefined}
          focusHeading={false}
          headingLevel="h2"
          emptyState={
            <ResultStates
              type="no-results"
              title={t('designSystem.commerce.listingEmptyTitle')}
              description={t('designSystem.commerce.listingEmptyDescription')}
            />
          }
        />
      </DsBlock>

      <DsBlock title={t('designSystem.store.listing.navigation')} description={t('designSystem.store.listing.navigationDescription')} layers={[DS_LAYERS.molecule]}>
        <DsSample title={DS_COMPONENT_TITLES.breadcrumbs}>
          <Breadcrumbs items={DS_BREADCRUMBS} />
        </DsSample>
        <DsSample title={DS_COMPONENT_TITLES.searchEmpty}>
          <SearchEmptyState
            query={DS_SAMPLE.searchQuery}
            onClearFilters={() => showInfo(t('designSystem.commerce.filtersCleared'))}
            onGoHome={() => showInfo(t('designSystem.commerce.goHome'))}
          />
        </DsSample>
      </DsBlock>
    </DsGroup>
  );
};
