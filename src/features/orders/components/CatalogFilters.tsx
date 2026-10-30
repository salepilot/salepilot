import React, { useEffect, useRef, useState } from 'react';
import type { CatalogCollection, CatalogCategory } from '@/shared/api';
import { useDebounce } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import { Button, Icon, Input, Select } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { CATALOG_PRODUCT_STATUS } from '../api/catalog.constants';

/** Espera antes de consultar al servidor mientras se escribe. */
const SEARCH_DEBOUNCE_MS = 300;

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
  const [draft, setDraft] = useState(search);
  const debouncedDraft = useDebounce(draft, SEARCH_DEBOUNCE_MS);
  /** Último valor que esta barra escribió en la URL: distingue «mis cambios» de «atrás/limpiar». */
  const pushed = useRef(search);

  useEffect(() => {
    if (debouncedDraft === pushed.current) return;
    pushed.current = debouncedDraft;
    onSearch(debouncedDraft);
    // onSearch solo reescribe la URL; el efecto debe reaccionar al texto con espera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedDraft]);

  useEffect(() => {
    if (search === pushed.current) return;
    pushed.current = search;
    setDraft(search);
  }, [search]);

  return (
    <section className="space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4" aria-label={t('catalog.filters')}>
      <div className={RESPONSIVE_GRID.filters}>
        <Input
          type="search"
          aria-label={t('catalog.searchLabel')}
          placeholder={t('catalog.searchPlaceholder')}
          value={draft}
          maxLength={180}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Select aria-label={t('catalog.filterStatus')} value={status} onChange={(event) => onStatus(event.target.value)}>
          <option value="">{t('catalog.allStatuses')}</option>
          <option value={CATALOG_PRODUCT_STATUS.active}>{t('catalog.statusActive')}</option>
          <option value={CATALOG_PRODUCT_STATUS.draft}>{t('catalog.statusDraft')}</option>
          <option value={CATALOG_PRODUCT_STATUS.archived}>{t('catalog.statusArchived')}</option>
        </Select>
        <Select aria-label={t('catalog.filterCategory')} value={categoryId} onChange={(event) => onCategory(event.target.value)}>
          <option value="">{t('catalog.allCategories')}</option>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </Select>
        <Select aria-label={t('catalog.filterCollection')} value={collectionId} onChange={(event) => onCollection(event.target.value)}>
          <option value="">{t('catalog.allCollections')}</option>
          {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
        </Select>
      </div>
      {hasFilters && (
        <Button variant="ghost" size="sm" onClick={() => { setDraft(''); pushed.current = ''; onClear(); }}>
          <Icon name="FunnelX" size={14} /> {t('catalog.clearFilters')}
        </Button>
      )}
    </section>
  );
};
