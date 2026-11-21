import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { CatalogProductInput } from '@/shared/api';
import { ApiError } from '@/shared/api';
import { ErrorState, BackButton, DetailHeader, Icon, Skeleton, UnsavedChangesGuard } from '@/shared/ui';
import { useRBAC } from '@/shared/entitlements';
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
  const canEdit = useRBAC().checkPermission('edit_catalog').allowed;
  const [isDirty, setIsDirty] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  const isLoading = taxonomyQuery.isLoading || (isEdit && productQuery.isLoading);
  const loadError = taxonomyQuery.error ?? (isEdit ? productQuery.error : null);
  const fallback = id ? catalogProductPath(id) : CATALOG_PATH;

  useEffect(() => {
    if (!isLoading || !canEdit) headingRef.current?.focus({ preventScroll: true });
  }, [isLoading, canEdit]);

  useEffect(() => {
    document.title = `${t(isEdit ? 'catalog.modalEditTitle' : 'catalog.newProduct')} · ${t('common.appName')}`;
  }, [isEdit, t]);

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
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-4`}>
        <div role="alert" className="flex flex-col items-center gap-2 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-8 text-center">
          <Icon name="ShieldAlert" size={28} className="text-[var(--color-danger)]" />
          <h1 ref={headingRef} tabIndex={-1} className="text-lg font-bold text-[var(--color-text)] outline-none">{t('catalog.noPermissionTitle')}</h1>
          <p className="max-w-md text-sm text-[var(--color-text-muted)]">{t('catalog.noPermissionDesc')}</p>
        </div>
        <BackButton fallback={CATALOG_PATH} label={t('catalog.backToCatalog')} />
      </div>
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
