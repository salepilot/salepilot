import { useState } from 'react';
import type { CatalogProduct, CatalogProductInput, CatalogProductStatus } from '@/shared/api';
import { ApiError, withRequestId } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';
import {
  Badge,
  Button,
  Card,
  Dialog,
  EmptyState,
  IconButton,
  Input,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow, Icon } from '@/shared/ui';
import { RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { ExportButton, ImportButton, compactFilters } from '@/shared/dataTransfer';
import { CATALOG_PRODUCT_STATUS } from '../api/catalog.constants';
import {
  useAdjustCatalogInventory,
  useBulkUpdateCatalogProducts,
  useDeleteCatalogProduct,
  useInvalidateCatalog,
  useSaveCatalogProduct,
} from '../api/useCatalogApi';
import { CatalogInventoryDialog } from '../components/CatalogInventoryDialog';
import { ProductModal } from '../components/ProductModal';
import { useCatalog } from '../hooks/useCatalog';

const statusBadgeVariant = (status: CatalogProductStatus): 'success' | 'warning' | 'neutral' =>
  status === CATALOG_PRODUCT_STATUS.active
    ? 'success'
    : status === CATALOG_PRODUCT_STATUS.archived
      ? 'warning'
      : 'neutral';

const productQuantity = (product: CatalogProduct): number =>
  product.variants.reduce((total, variant) => total + variant.quantity, 0);

export const Catalog = () => {
  const { t } = useTranslation();
  const {
    filters,
    filtersInvalid,
    setSearchTerm,
    setStatusFilter,
    setCategoryFilter,
    setCollectionFilter,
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
  const [actionError, setActionError] = useState<{
    error: unknown;
    fallback: TranslationKey;
    values?: Record<string, string | number>;
  } | null>(null);
  const [notice, setNotice] = useState('');

  const updateSelectedIds = (update: (current: string[]) => string[]) =>
    setSelection((current) => ({
      filterSignature,
      ids: update(current.filterSignature === filterSignature ? current.ids : []),
    }));

  const displayActionError = (actionErrorValue: {
    error: unknown;
    fallback: TranslationKey;
    values?: Record<string, string | number>;
  } | null): string => {
    if (!actionErrorValue) return '';
    return actionErrorValue.error instanceof ApiError
      ? withRequestId(actionErrorValue.error.message, actionErrorValue.error, t('catalog.requestId'))
      : t(actionErrorValue.fallback, actionErrorValue.values);
  };

  const openNewProduct = () => {
    setEditingProduct(undefined);
    setEditorKey((key) => key + 1);
    setActionError(null);
    setIsProductEditorOpen(true);
  };

  const openProductEditor = (product: CatalogProduct) => {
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
      setActionError({ error: deleteError, fallback: 'catalog.productDeleteFailed' });
    }
  };

  const runBulkUpdate = async (action: 'activate' | 'draft' | 'archive') => {
    setActionError(null);
    try {
      const result = await bulkUpdate.mutateAsync({ productIds: selectedIds, action });
      setNotice(t('catalog.bulkUpdated', { count: result.updatedCount }));
      updateSelectedIds(() => []);
      setIsBulkArchiveOpen(false);
    } catch (bulkError) {
      setActionError({ error: bulkError, fallback: 'catalog.bulkFailed' });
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
  const getStatusLabel = (status: CatalogProductStatus) => {
    if (status === CATALOG_PRODUCT_STATUS.active) return t('catalog.statusActive');
    if (status === CATALOG_PRODUCT_STATUS.archived) return t('catalog.statusArchived');
    return t('catalog.statusDraft');
  };

  if (isLoading) {
    return (
      <div className="space-y-6 pb-20">
        <div className="space-y-2"><Skeleton width="14rem" height="2rem" /><Skeleton width="22rem" height="1rem" /></div>
        <Skeleton height="5rem" />
        <div className={RESPONSIVE_GRID.catalog}>
          {Array.from({ length: 8 }, (_, index) => <Skeleton key={index} height="10rem" />)}
        </div>
      </div>
    );
  }

  if (isError) {
    const message = error instanceof ApiError
      ? withRequestId(error.message, error, t('catalog.requestId'))
      : t('catalog.loadFailed');
    return (
      <section className="space-y-4 rounded-2xl border border-[var(--color-danger)]/30 bg-[var(--color-surface)] p-6" aria-labelledby="catalog-error-title">
        <h1 id="catalog-error-title" className="text-xl font-bold text-[var(--color-text)]">{t('catalog.loadFailed')}</h1>
        <p role="alert" className="text-sm text-[var(--color-danger)]">{message}</p>
        <Button onClick={retry}>{t('catalog.retry')}</Button>
      </section>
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
      >
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row">
          <Button variant="danger" onClick={() => void handleDeleteProduct()} isLoading={deleteProduct.isPending} className="sm:flex-1">
            {t('catalog.confirmDelete')}
          </Button>
          <Button variant="secondary" onClick={() => setProductToDelete(null)} className="sm:flex-1">
            {t('catalog.cancel')}
          </Button>
        </div>
      </Dialog>
      <Dialog
        isOpen={isBulkArchiveOpen}
        onClose={() => setIsBulkArchiveOpen(false)}
        title={t('catalog.bulkArchive')}
        description={t('catalog.confirmBulkArchive', { count: selectedIds.length })}
        maxWidth="sm"
      >
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row">
          <Button variant="danger" onClick={() => void runBulkUpdate('archive')} isLoading={bulkUpdate.isPending} className="sm:flex-1">
            {t('catalog.bulkArchive')}
          </Button>
          <Button variant="secondary" onClick={() => setIsBulkArchiveOpen(false)} className="sm:flex-1">
            {t('catalog.cancel')}
          </Button>
        </div>
      </Dialog>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--color-text)]">{t('catalog.title')}</h1>
            {role === 'viewer' && <Badge variant="warning">{t('catalog.readOnly')}</Badge>}
          </div>
          <p className="text-sm text-[var(--color-text-muted)]">{t('catalog.subtitle')}</p>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">{t('catalog.totalProducts', { count: total })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && <ImportButton entity="catalog_products" onCompleted={() => void invalidateCatalog()} />}
          <ExportButton entity="catalog_products" filters={exportFilters} />
          {canEdit && (
            <Button onClick={openNewProduct}>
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

      <section className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4" aria-label={t('catalog.filters')}>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input
            type="search"
            aria-label={t('catalog.searchLabel')}
            placeholder={t('catalog.searchPlaceholder')}
            value={filters.search}
            maxLength={180}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
          <select
            aria-label={t('catalog.filterStatus')}
            value={filters.status}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]"
          >
            <option value="">{t('catalog.allStatuses')}</option>
            <option value={CATALOG_PRODUCT_STATUS.active}>{t('catalog.statusActive')}</option>
            <option value={CATALOG_PRODUCT_STATUS.draft}>{t('catalog.statusDraft')}</option>
            <option value={CATALOG_PRODUCT_STATUS.archived}>{t('catalog.statusArchived')}</option>
          </select>
          <select
            aria-label={t('catalog.filterCategory')}
            value={filters.categoryId}
            onChange={(event) => setCategoryFilter(event.target.value)}
            className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]"
          >
            <option value="">{t('catalog.allCategories')}</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          <select
            aria-label={t('catalog.filterCollection')}
            value={filters.collectionId}
            onChange={(event) => setCollectionFilter(event.target.value)}
            className="min-h-11 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text)]"
          >
            <option value="">{t('catalog.allCollections')}</option>
            {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label={t('catalog.viewMode')} className="flex items-center gap-2">
            <IconButton variant={viewMode === 'cards' ? 'secondary' : 'ghost'} aria-label={t('catalog.viewCards')} title={t('catalog.viewCards')} aria-pressed={viewMode === 'cards'} onClick={() => setViewMode('cards')}>
              <Icon name="LayoutGrid" size={16} />
            </IconButton>
            <IconButton variant={viewMode === 'table' ? 'secondary' : 'ghost'} aria-label={t('catalog.viewTable')} title={t('catalog.viewTable')} aria-pressed={viewMode === 'table'} onClick={() => setViewMode('table')}>
              <Icon name="List" size={16} />
            </IconButton>
          </div>
          {canEdit && selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" aria-label={t('catalog.bulkAction')}>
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
        </div>
      </section>

      {products.length === 0 ? (
        <EmptyState
          title={filters.search || filters.status || filters.categoryId || filters.collectionId ? t('catalog.emptySearch') : t('catalog.empty')}
          description={filters.search || filters.status || filters.categoryId || filters.collectionId ? undefined : t('catalog.emptyHint')}
          {...(canEdit && !filters.search && !filters.status && !filters.categoryId && !filters.collectionId
            ? { actionLabel: t('catalog.newProduct'), onAction: openNewProduct }
            : {})}
        />
      ) : viewMode === 'cards' ? (
        <div className={RESPONSIVE_GRID.catalog}>
          {products.map((product) => (
            <Card key={product.id} className="flex flex-col justify-between p-5">
              <div>
                <div className="mb-3 flex items-start justify-between gap-3">
                  {canEdit && (
                    <label className="flex min-h-11 items-center gap-2 text-sm text-[var(--color-text-muted)]">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(product.id)}
                        onChange={() => toggleProduct(product.id)}
                        aria-label={t('catalog.selectProduct', { name: product.title })}
                      />
                      {t('catalog.select')}
                    </label>
                  )}
                  <Badge variant={statusBadgeVariant(product.status)}>{getStatusLabel(product.status)}</Badge>
                </div>
                <h2 className="font-bold text-[var(--color-text)]">{product.title}</h2>
                <p className="mt-1 text-xs text-[var(--color-text-muted)]">{product.variants[0]?.sku || t('catalog.noSku')}</p>
                <p className="mt-3 text-lg font-bold text-[var(--color-primary)]">
                  {formatCurrencyCOP(product.variants[0]?.priceCop ?? 0)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="neutral">{categoryName(product.categoryId)}</Badge>
                  {product.collectionIds.map((collectionId) => {
                    const collection = collections.find((item) => item.id === collectionId);
                    return collection ? <Badge key={collection.id} variant="info">{collection.name}</Badge> : null;
                  })}
                  <Badge variant={product.trackInventory && productQuantity(product) === 0 ? 'warning' : 'neutral'}>
                    {product.trackInventory
                      ? t('catalog.stockUnits', { count: productQuantity(product) })
                      : t('catalog.inventoryTrackingOff')}
                  </Badge>
                </div>
              </div>
              {canEdit && (
                <div className="mt-4 flex flex-wrap gap-2 border-t border-[var(--color-border)] pt-3">
                  <Button variant="outline" size="sm" onClick={() => openProductEditor(product)}>
                    <Icon name="SquarePen" size={14} /> {t('catalog.edit')}
                  </Button>
                  {product.trackInventory && (
                    <Button variant="outline" size="sm" onClick={() => openInventoryDialog(product)}>
                      <Icon name="PackagePlus" size={14} /> {t('catalog.adjustInventory')}
                    </Button>
                  )}
                  {canDelete && (
                    <Button variant="danger" size="sm" onClick={() => setProductToDelete(product)}>
                      <Icon name="Trash2" size={14} /> {t('catalog.delete')}
                    </Button>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                {canEdit && (
                  <TableHead>
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleVisibleProducts}
                      aria-label={t('catalog.selectedVisibleCount', { count: products.length })}
                    />
                  </TableHead>
                )}
                <TableHead>{t('catalog.name')}</TableHead>
                <TableHead>{t('catalog.sku')}</TableHead>
                <TableHead>{t('catalog.price')}</TableHead>
                <TableHead>{t('catalog.stock')}</TableHead>
                <TableHead>{t('catalog.statusName')}</TableHead>
                <TableHead>{t('catalog.categoryName')}</TableHead>
                <TableHead>{t('catalog.collectionName')}</TableHead>
                <TableHead className="text-right">{t('catalog.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((product) => (
                <TableRow key={product.id}>
                  {canEdit && (
                    <TableCell>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(product.id)}
                        onChange={() => toggleProduct(product.id)}
                        aria-label={t('catalog.selectProduct', { name: product.title })}
                      />
                    </TableCell>
                  )}
                  <TableCell className="font-semibold text-[var(--color-text)]">{product.title}</TableCell>
                  <TableCell className="font-mono text-xs text-[var(--color-text-muted)]">{product.variants[0]?.sku || t('catalog.noSku')}</TableCell>
                  <TableCell className="font-bold text-[var(--color-primary)]">{formatCurrencyCOP(product.variants[0]?.priceCop ?? 0)}</TableCell>
                  <TableCell>{product.trackInventory ? t('catalog.stockUnits', { count: productQuantity(product) }) : t('catalog.inventoryTrackingOff')}</TableCell>
                  <TableCell><Badge variant={statusBadgeVariant(product.status)}>{getStatusLabel(product.status)}</Badge></TableCell>
                  <TableCell>{categoryName(product.categoryId)}</TableCell>
                  <TableCell>{product.collectionIds.map((id) => collections.find((collection) => collection.id === id)?.name).filter(Boolean).join(', ') || t('catalog.noCollections')}</TableCell>
                  <TableCell>
                    {canEdit && (
                      <div className="flex justify-end gap-2">
                        <IconButton variant="outline" onClick={() => openProductEditor(product)} aria-label={t('catalog.editProduct', { name: product.title })} title={t('catalog.editProduct', { name: product.title })}>
                          <Icon name="SquarePen" size={16} />
                        </IconButton>
                        {product.trackInventory && (
                          <IconButton variant="outline" onClick={() => openInventoryDialog(product)} aria-label={t('catalog.adjustInventory')} title={t('catalog.adjustInventory')}>
                            <Icon name="PackagePlus" size={16} />
                          </IconButton>
                        )}
                        {canDelete && (
                          <IconButton variant="danger" onClick={() => setProductToDelete(product)} aria-label={t('catalog.deleteProduct', { name: product.title })} title={t('catalog.deleteProduct', { name: product.title })}>
                            <Icon name="Trash2" size={16} />
                          </IconButton>
                        )}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {canEdit && products.length > 0 && viewMode === 'cards' && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" onClick={toggleVisibleProducts}>
            <Icon name="SquareCheck" size={16} />
            {t(allVisibleSelected ? 'catalog.deselectVisible' : 'catalog.selectedVisibleCount', { count: products.length })}
          </Button>
        </div>
      )}
      {hasNextPage && (
        <div className="flex justify-center">
          <Button variant="outline" onClick={() => void fetchNextPage()} isLoading={isFetchingNextPage}>
            {t('catalog.loadMore')}
          </Button>
        </div>
      )}
    </div>
  );
};
