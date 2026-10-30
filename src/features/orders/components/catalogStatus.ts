import type { CatalogProductStatus } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { CATALOG_PRODUCT_STATUS } from '../api/catalog.constants';

export const catalogStatusBadgeVariant = (status: CatalogProductStatus): 'success' | 'warning' | 'neutral' =>
  status === CATALOG_PRODUCT_STATUS.active
    ? 'success'
    : status === CATALOG_PRODUCT_STATUS.archived
      ? 'warning'
      : 'neutral';

export const useCatalogStatusLabel = () => {
  const { t } = useTranslation();
  return (status: CatalogProductStatus): string => {
    if (status === CATALOG_PRODUCT_STATUS.active) return t('catalog.statusActive');
    if (status === CATALOG_PRODUCT_STATUS.archived) return t('catalog.statusArchived');
    return t('catalog.statusDraft');
  };
};
