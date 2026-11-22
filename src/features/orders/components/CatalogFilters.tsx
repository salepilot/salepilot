import React from 'react';
import type { CatalogCollection, CatalogCategory } from '@/shared/api';
import { useMediaQuery, useSearchDraft } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { Button, FilterSheet, Icon, Input, Select, type FilterSheetChip } from '@/shared/ui';
import { DESKTOP_FILTERS_MEDIA_QUERY, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { CATALOG_CHIP_KEYS, CATALOG_PRODUCT_STATUS } from '../api/catalog.constants';

interface CatalogFiltersProps {
  search: string;
  status: string;
  categoryId: string;
  collectionId: string;
  categories: CatalogCategory[];
  collections: CatalogCollection[];
  hasFilters: boolean;
  onSearch: (value: string) => void;
  onStatus: (value: string) => void;
  onCategory: (value: string) => void;
  onCollection: (value: string) => void;
  onClear: () => void;
}

export const CatalogFilters: React.FC<CatalogFiltersProps> = ({
  search,
  status,
  categoryId,
  collectionId,
  categories,
  collections,
  hasFilters,
  onSearch,
  onStatus,
  onCategory,
  onCollection,
  onClear,
}) => {
  const { t } = useTranslation();
  const isDesktop = useMediaQuery(DESKTOP_FILTERS_MEDIA_QUERY);
  const { draft, setDraft, reset } = useSearchDraft(search, onSearch);

  const clearAll = () => {
    reset();
    onClear();
  };

  const searchInput = (
    <Input
      type="search"
      aria-label={t('catalog.searchLabel')}
      placeholder={t('catalog.searchPlaceholder')}
      value={draft}
      maxLength={180}
      onChange={(event) => setDraft(event.target.value)}
    />
  );
  const statusSelect = (
    <Select aria-label={t('catalog.filterStatus')} value={status} onChange={(event) => onStatus(event.target.value)}>
      <option value="">{t('catalog.allStatuses')}</option>
      <option value={CATALOG_PRODUCT_STATUS.active}>{t('catalog.statusActive')}</option>
      <option value={CATALOG_PRODUCT_STATUS.draft}>{t('catalog.statusDraft')}</option>
      <option value={CATALOG_PRODUCT_STATUS.archived}>{t('catalog.statusArchived')}</option>
    </Select>
  );
  const categorySelect = (
    <Select aria-label={t('catalog.filterCategory')} value={categoryId} onChange={(event) => onCategory(event.target.value)}>
      <option value="">{t('catalog.allCategories')}</option>
      {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
    </Select>
  );
  const collectionSelect = (
    <Select aria-label={t('catalog.filterCollection')} value={collectionId} onChange={(event) => onCollection(event.target.value)}>
      <option value="">{t('catalog.allCollections')}</option>
      {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
    </Select>
  );

  if (!isDesktop) {
    const statusLabels: Record<string, string> = {
      [CATALOG_PRODUCT_STATUS.active]: t('catalog.statusActive'),
      [CATALOG_PRODUCT_STATUS.draft]: t('catalog.statusDraft'),
      [CATALOG_PRODUCT_STATUS.archived]: t('catalog.statusArchived'),
    };
    const chips: FilterSheetChip[] = [];
    if (status) chips.push({ key: CATALOG_CHIP_KEYS.status, label: statusLabels[status] ?? status, onRemove: () => onStatus('') });
    if (categoryId) {
      chips.push({
        key: CATALOG_CHIP_KEYS.category,
        label: categories.find((category) => category.id === categoryId)?.name ?? categoryId,
        onRemove: () => onCategory(''),
      });
    }
    if (collectionId) {
      chips.push({
        key: CATALOG_CHIP_KEYS.collection,
        label: collections.find((collection) => collection.id === collectionId)?.name ?? collectionId,
        onRemove: () => onCollection(''),
      });
    }
    return (
      <FilterSheet title={t('catalog.filters')} search={searchInput} chips={chips} onClear={clearAll}>
        {statusSelect}
        {categorySelect}
        {collectionSelect}
      </FilterSheet>
    );
  }

  return (
    <section className="space-y-3" aria-label={t('catalog.filters')}>
      <div className={RESPONSIVE_GRID.filters}>
        {searchInput}
        {statusSelect}
        {categorySelect}
        {collectionSelect}
      </div>
      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={clearAll}>
          <Icon name="FunnelX" size={14} /> {t('catalog.clearFilters')}
        </Button>
      )}
    </section>
  );
};
