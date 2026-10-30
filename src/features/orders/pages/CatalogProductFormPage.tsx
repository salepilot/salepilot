import { useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { CatalogProductInput } from '@/shared/api';
import { ApiError } from '@/shared/api';
import { ErrorState, BackButton, Skeleton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { PAGE_WIDTH_CLASSES } from '@/shared/ui/responsive.constants';
import { useCatalogProduct, useCatalogTaxonomy, useSaveCatalogProduct } from '../api/useCatalogApi';
import { CatalogProductForm } from '../components/CatalogProductForm';
import { CATALOG_PATH, catalogProductPath } from './catalog.paths';

/** Alta y edición del producto como página propia (Page-level Master-Detail). */
export const CatalogProductFormPage = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const productQuery = useCatalogProduct(id);
  const taxonomyQuery = useCatalogTaxonomy();
  const saveProduct = useSaveCatalogProduct();
  const headingRef = useRef<HTMLHeadingElement>(null);

  const isLoading = taxonomyQuery.isLoading || (isEdit && productQuery.isLoading);
  const loadError = taxonomyQuery.error ?? (isEdit ? productQuery.error : null);
  const fallback = id ? catalogProductPath(id) : CATALOG_PATH;

  useEffect(() => {
    if (!isLoading) headingRef.current?.focus({ preventScroll: true });
  }, [isLoading]);

  useEffect(() => {
    document.title = `${t(isEdit ? 'catalog.modalEditTitle' : 'catalog.newProduct')} · ${t('common.appName')}`;
  }, [isEdit, t]);

  const handleSave = async (product: CatalogProductInput) => {
    const saved = await saveProduct.mutateAsync({ ...(id ? { id } : {}), product });
    navigate(catalogProductPath(saved.id), { replace: true });
  };

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className={`${PAGE_WIDTH_CLASSES.detail} space-y-6`}>
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-8 w-64 rounded-xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (loadError || (isEdit && !productQuery.data)) {
    const isNotFound = isEdit
      && !productQuery.data
      && productQuery.error instanceof ApiError
      && productQuery.error.status === 404;
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-4`}>
        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
          {t(isNotFound ? 'catalog.productNotFound' : 'catalog.productLoadError')}
        </h1>
        <ErrorState
          error={loadError}
          title={t(isNotFound ? 'catalog.productNotFound' : 'catalog.productLoadError')}
          message={t(isNotFound ? 'catalog.productNotFoundDesc' : 'catalog.productLoadErrorDesc')}
          {...(loadError && !isNotFound ? { onRetry: () => { void taxonomyQuery.refetch(); if (isEdit) void productQuery.refetch(); } } : {})}
        />
        <BackButton fallback={fallback} label={t('catalog.backToCatalog')} />
      </div>
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-20`}>
      <div className="flex items-start gap-3">
        <BackButton fallback={fallback} label={t('catalog.backToCatalog')} />
        <div className="min-w-0">
          <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none">
            {t(isEdit ? 'catalog.modalEditTitle' : 'catalog.newProduct')}
          </h1>
          <p className="text-sm text-[var(--color-text-muted)]">{t('catalog.editorDescription')}</p>
        </div>
      </div>

      <CatalogProductForm
        product={productQuery.data}
        categories={taxonomyQuery.data?.categories ?? []}
        collections={taxonomyQuery.data?.collections ?? []}
        onSave={handleSave}
        onCancel={() => navigate(fallback)}
        submitLabel={t(isEdit ? 'catalog.saveChanges' : 'catalog.createProduct')}
      />
    </div>
  );
};
