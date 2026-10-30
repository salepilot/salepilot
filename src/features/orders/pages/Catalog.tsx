import { useState } from 'react';
import type { CatalogProduct, CatalogProductInput } from '@/shared/api';
import { ApiError, withRequestId } from '@/shared/api';
import { useMediaQuery } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import {
  Badge,
  Button,
  Dialog,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Skeleton,
} from '@/shared/ui';
import { RESPONSIVE_GRID, XL_MEDIA_QUERY } from '@/shared/ui/responsive.constants';
import { ExportButton, ImportButton, compactFilters } from '@/shared/dataTransfer';
import {
  useAdjustCatalogInventory,
  useBulkUpdateCatalogProducts,
  useDeleteCatalogProduct,
  useInvalidateCatalog,
  useSaveCatalogProduct,
} from '../api/useCatalogApi';
import { CatalogFilters } from '../components/CatalogFilters';
import { CatalogInventoryDialog } from '../components/CatalogInventoryDialog';
import { CatalogProductCard } from '../components/CatalogProductCard';
import { CatalogTable } from '../components/CatalogTable';
import { ProductModal } from '../components/ProductModal';
import { useCatalog } from '../hooks/useCatalog';

interface ActionError {
  error: unknown;
  fallback: TranslationKey;
}

export const Catalog = () => {
  const { t } = useTranslation();
  const {
    filters,
    filtersInvalid,
    hasFilters,
    setSearchTerm,
    setStatusFilter,
    setCategoryFilter,
    setCollectionFilter,
    clearFilters,
    viewMode,
    setViewMode,
    products,
    total,
    categories,
    collections,
    isLoading,
    isError,
    error,
    retry,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
    role,
    canEdit,
    canDelete,
  } = useCatalog();
  /** La tabla de 9 columnas solo cabe sin scroll horizontal desde xl; por debajo, tarjetas. */
  const isTableAvailable = useMediaQuery(XL_MEDIA_QUERY);
  const showTable = isTableAvailable && viewMode === 'table';
  const saveProduct = useSaveCatalogProduct();
  const deleteProduct = useDeleteCatalogProduct();
  const bulkUpdate = useBulkUpdateCatalogProducts();
  const inventoryAdjustment = useAdjustCatalogInventory();
  const invalidateCatalog = useInvalidateCatalog();
  const exportFilters = compactFilters({ q: filters.search, status: filters.status, categoryId: filters.categoryId, collectionId: filters.collectionId });
  const [isProductEditorOpen, setIsProductEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<CatalogProduct>();
  const [editorKey, setEditorKey] = useState(0);
  const [productToDelete, setProductToDelete] = useState<CatalogProduct | null>(null);
  const [inventoryProduct, setInventoryProduct] = useState<CatalogProduct | null>(null);
  const [inventoryDialogKey, setInventoryDialogKey] = useState(0);
  const [isBulkArchiveOpen, setIsBulkArchiveOpen] = useState(false);
  const filterSignature = JSON.stringify(filters);
  const [selection, setSelection] = useState<{ filterSignature: string; ids: string[] }>({
    filterSignature,
    ids: [],
  });
  const selectedIds = selection.filterSignature === filterSignature ? selection.ids : [];
  const [actionError, setActionError] = useState<ActionError | null>(null);
  const [notice, setNotice] = useState('');

  const updateSelectedIds = (update: (current: string[]) => string[]) =>
    setSelection((current) => ({
      filterSignature,
      ids: update(current.filterSignature === filterSignature ? current.ids : []),
    }));

  const displayActionError = (value: ActionError): string =>
    value.error instanceof ApiError
      ? withRequestId(t(value.fallback), value.error, t('catalog.requestId'))
      : t(value.fallback);

  const openProductEditor = (product?: CatalogProduct) => {
    setEditingProduct(product);
    setEditorKey((key) => key + 1);
    setActionError(null);
    setIsProductEditorOpen(true);
  };

  const openInventoryDialog = (product: CatalogProduct) => {
    setInventoryProduct(product);
    setInventoryDialogKey((key) => key + 1);
  };

  const handleSaveProduct = async (input: CatalogProductInput) => {
    await saveProduct.mutateAsync({
      ...(editingProduct ? { id: editingProduct.id } : {}),
      product: input,
    });
    setIsProductEditorOpen(false);
    setEditingProduct(undefined);
    setNotice(t('catalog.productSaved'));
  };

  const handleDeleteProduct = async () => {
    if (!productToDelete) return;
    setActionError(null);
    try {
      await deleteProduct.mutateAsync(productToDelete.id);
      updateSelectedIds((ids) => ids.filter((id) => id !== productToDelete.id));
      setProductToDelete(null);
      setNotice(t('catalog.productDeleted'));
    } catch (deleteError) {
      setProductToDelete(null);
      setActionError({ error: deleteError, fallback: 'catalog.productDeleteFailed' });
    }
  };

  const runBulkUpdate = async (action: 'activate' | 'draft' | 'archive') => {
    setActionError(null);
    try {
      const result = await bulkUpdate.mutateAsync({ productIds: selectedIds, action });
      setNotice(t('catalog.bulkUpdated', { count: result.updatedCount }));
      updateSelectedIds(() => []);
    } catch (bulkError) {
      setActionError({ error: bulkError, fallback: 'catalog.bulkFailed' });
    } finally {
      setIsBulkArchiveOpen(false);
    }
  };

  const handleInventoryAdjustment = async (variantId: string, delta: number, reason: string) => {
    if (!inventoryProduct) return;
    await inventoryAdjustment.mutateAsync({ id: inventoryProduct.id, variantId, delta, reason });
    setNotice(t('catalog.adjustmentSaved'));
  };

  const toggleProduct = (id: string) => {
    updateSelectedIds((current) => current.includes(id)
      ? current.filter((selectedId) => selectedId !== id)
      : [...current, id]);
  };

  const allVisibleSelected = products.length > 0 && products.every((product) => selectedIds.includes(product.id));
  const toggleVisibleProducts = () => {
    updateSelectedIds((current) => allVisibleSelected
      ? current.filter((id) => !products.some((product) => product.id === id))
      : [...new Set([...current, ...products.map((product) => product.id)])]);
  };

  const categoryName = (categoryId: string | null) =>
    categories.find((category) => category.id === categoryId)?.name ?? t('catalog.noCategory');

  if (isLoading) {
    return (
      <div role="status" aria-busy="true" className="space-y-6 pb-20">
        <span className="sr-only">{t('catalog.loading')}</span>
        <div className="space-y-2"><Skeleton width="14rem" height="2rem" /><Skeleton width="22rem" height="1rem" /></div>
        <Skeleton height="5rem" />
        <div className={RESPONSIVE_GRID.catalog}>
          {Array.from({ length: 8 }, (_, index) => <Skeleton key={index} height="18rem" />)}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        error={error}
        title={t('catalog.loadFailed')}
        message={t('catalog.loadErrorDesc')}
        onRetry={retry}
      />
    );
  }

  return (
    <div className="space-y-6 pb-20">
      <ProductModal
        key={`editor-${editorKey}`}
        isOpen={isProductEditorOpen}
        onClose={() => {
          setIsProductEditorOpen(false);
          setEditingProduct(undefined);
        }}
        onSave={handleSaveProduct}
        product={editingProduct}
        categories={categories}
        collections={collections}
      />
      <CatalogInventoryDialog
        key={`inventory-${inventoryDialogKey}`}
        product={inventoryProduct}
        onClose={() => setInventoryProduct(null)}
        onSave={async (variantId, delta, reason) => {
          await handleInventoryAdjustment(variantId, delta, reason);
        }}
      />
      <Dialog
        isOpen={productToDelete !== null}
        onClose={() => setProductToDelete(null)}
        title={t('catalog.confirmDeleteTitle')}
        description={t('catalog.confirmDeleteMessage', { name: productToDelete?.title ?? '' })}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row">
          <Button variant="danger" onClick={() => void handleDeleteProduct()} isLoading={deleteProduct.isPending} className="sm:flex-1">
            <Icon name="Trash2" size={16} /> {t('catalog.confirmDelete')}
          </Button>
          <Button variant="secondary" onClick={() => setProductToDelete(null)} className="sm:flex-1">
            <Icon name="X" size={16} /> {t('catalog.cancel')}
          </Button>
        </div>
      </Dialog>
      <Dialog
        isOpen={isBulkArchiveOpen}
        onClose={() => setIsBulkArchiveOpen(false)}
        title={t('catalog.bulkArchive')}
        description={t('catalog.confirmBulkArchive', { count: selectedIds.length })}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row">
          <Button variant="danger" onClick={() => void runBulkUpdate('archive')} isLoading={bulkUpdate.isPending} className="sm:flex-1">
            <Icon name="Archive" size={16} /> {t('catalog.bulkArchive')}
          </Button>
          <Button variant="secondary" onClick={() => setIsBulkArchiveOpen(false)} className="sm:flex-1">
            <Icon name="X" size={16} /> {t('catalog.cancel')}
          </Button>
        </div>
      </Dialog>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--color-text)] outline-none">{t('catalog.title')}</h1>
            {role === 'viewer' && <Badge variant="warning">{t('catalog.readOnly')}</Badge>}
          </div>
          <p className="text-sm text-[var(--color-text-muted)]">{t('catalog.subtitle')}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && <ImportButton entity="catalog_products" onCompleted={() => void invalidateCatalog()} />}
          <ExportButton entity="catalog_products" filters={exportFilters} />
          {canEdit && (
            <Button onClick={() => openProductEditor()}>
              <Icon name="Plus" size={16} /> {t('catalog.newProduct')}
            </Button>
          )}
        </div>
      </div>

      {filtersInvalid && (
        <p role="alert" className="rounded-xl border border-[var(--color-warning-text)]/30 bg-[var(--color-warning-bg)] p-3 text-sm text-[var(--color-warning-text)]">
          {t('catalog.invalidFilters')}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-text)]">
          {displayActionError(actionError)}
        </p>
      )}
      {notice && (
        <div role="status" aria-live="polite" className="rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]">
          <div className="flex items-start justify-between gap-3">
            <span>{notice}</span>
            <IconButton aria-label={t('common.close')} title={t('common.close')} variant="ghost" onClick={() => setNotice('')}>
              <Icon name="X" size={16} />
            </IconButton>
          </div>
        </div>
      )}

      <CatalogFilters
        search={filters.search}
        status={filters.status}
        categoryId={filters.categoryId}
        collectionId={filters.collectionId}
        categories={categories}
        collections={collections}
        hasFilters={hasFilters}
        onSearch={setSearchTerm}
        onStatus={setStatusFilter}
        onCategory={setCategoryFilter}
        onCollection={setCollectionFilter}
        onClear={clearFilters}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
        <span className="px-2 text-xs font-medium text-[var(--color-text-muted)]" aria-live="polite">
          {t('catalog.showingOf', { count: products.length, total })}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {canEdit && selectedIds.length > 0 && (
            <div role="group" className="flex flex-wrap items-center gap-2" aria-label={t('catalog.bulkAction')}>
              <span className="text-sm font-semibold text-[var(--color-text)]">{t('catalog.selectedCount', { count: selectedIds.length })}</span>
              <Button size="sm" variant="outline" onClick={() => void runBulkUpdate('activate')} disabled={bulkUpdate.isPending}>
                <Icon name="CircleCheck" size={14} /> {t('catalog.bulkActivate')}
              </Button>
              <Button size="sm" variant="outline" onClick={() => void runBulkUpdate('draft')} disabled={bulkUpdate.isPending}>
                <Icon name="FilePen" size={14} /> {t('catalog.bulkDraft')}
              </Button>
              <Button size="sm" variant="danger" onClick={() => setIsBulkArchiveOpen(true)}>
                <Icon name="Archive" size={14} /> {t('catalog.bulkArchive')}
              </Button>
            </div>
          )}
          {isTableAvailable && (
            <div role="group" aria-label={t('catalog.viewMode')} className="flex items-center gap-1">
              <IconButton variant={viewMode === 'cards' ? 'secondary' : 'ghost'} aria-label={t('catalog.viewCards')} title={t('catalog.viewCards')} aria-pressed={viewMode === 'cards'} onClick={() => setViewMode('cards')}>
                <Icon name="LayoutGrid" size={16} />
              </IconButton>
              <IconButton variant={viewMode === 'table' ? 'secondary' : 'ghost'} aria-label={t('catalog.viewTable')} title={t('catalog.viewTable')} aria-pressed={viewMode === 'table'} onClick={() => setViewMode('table')}>
                <Icon name="List" size={16} />
              </IconButton>
            </div>
          )}
        </div>
      </div>

      {products.length === 0 ? (
        hasFilters ? (
          <EmptyState
            headingLevel="h2"
            title={t('catalog.emptySearch')}
            actionLabel={t('catalog.clearFilters')}
            actionIcon={<Icon name="FunnelX" size={14} />}
            onAction={clearFilters}
          />
        ) : (
          <EmptyState
            headingLevel="h2"
            title={t('catalog.empty')}
            description={t('catalog.emptyHint')}
            {...(canEdit
              ? { actionLabel: t('catalog.newProduct'), actionIcon: <Icon name="Plus" size={14} />, onAction: () => openProductEditor() }
              : {})}
          />
        )
      ) : showTable ? (
        <CatalogTable
          products={products}
          collections={collections}
          categoryName={categoryName}
          selectedIds={selectedIds}
          allVisibleSelected={allVisibleSelected}
          canEdit={canEdit}
          canDelete={canDelete}
          onToggle={toggleProduct}
          onToggleVisible={toggleVisibleProducts}
          onEdit={openProductEditor}
          onAdjustInventory={openInventoryDialog}
          onDelete={setProductToDelete}
        />
      ) : (
        <div className="space-y-3">
          {canEdit && (
            <Button variant="outline" size="sm" onClick={toggleVisibleProducts}>
              <Icon name="SquareCheck" size={16} />
              {t(allVisibleSelected ? 'catalog.deselectVisible' : 'catalog.selectedVisibleCount', { count: products.length })}
            </Button>
          )}
          <div className={RESPONSIVE_GRID.catalog}>
            {products.map((product) => (
              <CatalogProductCard
                key={product.id}
                product={product}
                categoryName={categoryName(product.categoryId)}
                collections={collections}
                selected={selectedIds.includes(product.id)}
                canEdit={canEdit}
                canDelete={canDelete}
                onToggle={toggleProduct}
                onEdit={openProductEditor}
                onAdjustInventory={openInventoryDialog}
                onDelete={setProductToDelete}
              />
            ))}
          </div>
        </div>
      )}

      {hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => void fetchNextPage()} isLoading={isFetchingNextPage}>
            <Icon name="ChevronDown" size={16} /> {t('catalog.loadMore')}
          </Button>
        </div>
      )}
    </div>
  );
};
