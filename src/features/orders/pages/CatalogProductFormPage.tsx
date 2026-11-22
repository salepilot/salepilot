import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { CatalogProductInput } from '@/shared/api';
import { DetailStateView, classifyDetailState, DetailHeader, Skeleton, UnsavedChangesGuard } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
import { useTranslation } from '@/shared/i18n';
import { usePageTitle } from '@/shared/navigation';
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
  const canEdit = useRBAC().checkPermission('edit_catalog').allowed;
  const [isDirty, setIsDirty] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  const isLoading = taxonomyQuery.isLoading || (isEdit && productQuery.isLoading);
  const loadError = taxonomyQuery.error ?? (isEdit ? productQuery.error : null);
  const fallback = id ? catalogProductPath(id) : CATALOG_PATH;

  useEffect(() => {
    if (!isLoading || !canEdit) headingRef.current?.focus({ preventScroll: true });
  }, [isLoading, canEdit]);

  usePageTitle(`${t(isEdit ? 'catalog.modalEditTitle' : 'catalog.newProduct')} · ${t('common.appName')}`);

  const handleSave = async (product: CatalogProductInput) => {
    const saved = await saveProduct.mutateAsync({ ...(id ? { id } : {}), product });
    // La navegación ocurre en un efecto: así la guarda ya ve el formulario sin cambios pendientes.
    setSavedId(saved.id);
  };

  useEffect(() => {
    if (savedId) navigate(catalogProductPath(savedId), { replace: true });
  }, [savedId, navigate]);

  if (!canEdit) {
    return (
      <DetailStateView
        state="forbidden"
        title={t('catalog.noPermissionTitle')}
        message={t('catalog.noPermissionDesc')}
        backFallback={CATALOG_PATH}
        backLabel={t('catalog.backToCatalog')}
        headingRef={headingRef}
        className={PAGE_WIDTH_CLASSES.form}
      />
    );
  }

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className={`${PAGE_WIDTH_CLASSES.detail} space-y-6`}>
        <span className="sr-only">{t('common.loading')}</span>
        <DetailHeader isLoading title="" backFallback={fallback} backLabel={t('catalog.backToCatalog')} />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (loadError || (isEdit && !productQuery.data)) {
    const state = classifyDetailState(loadError, !isEdit || Boolean(productQuery.data));
    const isNotFound = state === 'notFound';
    return (
      <DetailStateView
        state={state}
        title={t(isNotFound ? 'catalog.productNotFound' : 'catalog.productLoadError')}
        message={t(isNotFound ? 'catalog.productNotFoundDesc' : 'catalog.productLoadErrorDesc')}
        backFallback={fallback}
        backLabel={t('catalog.backToCatalog')}
        headingRef={headingRef}
        error={loadError}
        onRetry={() => {
          void taxonomyQuery.refetch();
          if (isEdit) void productQuery.refetch();
        }}
        className={PAGE_WIDTH_CLASSES.form}
      />
    );
  }

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-20`}>
      <DetailHeader
        headingRef={headingRef}
        title={t(isEdit ? 'catalog.modalEditTitle' : 'catalog.newProduct')}
        backFallback={fallback}
        backLabel={t('catalog.backToCatalog')}
        subtitle={t('catalog.editorDescription')}
      />

      <CatalogProductForm
        product={productQuery.data}
        categories={taxonomyQuery.data?.categories ?? []}
        collections={taxonomyQuery.data?.collections ?? []}
        onSave={handleSave}
        onCancel={() => navigate(fallback)}
        submitLabel={t(isEdit ? 'catalog.saveChanges' : 'catalog.createProduct')}
        onDirtyChange={setIsDirty}
      />
      <UnsavedChangesGuard isDirty={isDirty && savedId === null} onDiscard={() => navigate(fallback)} showBanner={false} />
    </div>
  );
};
