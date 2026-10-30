import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { CatalogProduct } from '@/shared/api';
import { ApiError, withRequestId } from '@/shared/api';
import {
  Badge,
  BackButton,
  Button,
  Card,
  Dialog,
  ErrorState,
  Icon,
  LinkButton,
  MoneyText,
  SafeHtml,
  Skeleton,
} from '@/shared/ui';
import { PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';
import { useRBAC } from '@/shared/entitlements';
import { useTranslation, formatDate } from '@/shared/i18n';
import {
  useAdjustCatalogInventory,
  useCatalogProduct,
  useCatalogTaxonomy,
  useDeleteCatalogProduct,
} from '../api/useCatalogApi';
import { catalogProductQuantity, summarizeCatalogPrice } from '../api/catalogPricing';
import { CatalogInventoryDialog } from '../components/CatalogInventoryDialog';
import { catalogStatusBadgeVariant, useCatalogStatusLabel } from '../components/catalogStatus';
import { CATALOG_PATH, catalogProductEditPath } from './catalog.paths';

/** Ficha de producto del panel como página propia (Page-level Master-Detail). */
export const CatalogProductDetail = () => {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { role, checkPermission } = useRBAC();
  const statusLabel = useCatalogStatusLabel();
  const productQuery = useCatalogProduct(id);
  const taxonomyQuery = useCatalogTaxonomy();
  const inventoryAdjustment = useAdjustCatalogInventory();
  const deleteProduct = useDeleteCatalogProduct();
  const [inventoryProduct, setInventoryProduct] = useState<CatalogProduct | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const headingRef = useRef<HTMLHeadingElement>(null);

  const product = productQuery.data;
  const canEdit = checkPermission('edit_catalog').allowed;
  const canDelete = checkPermission('delete_product').allowed;
  const price = product ? summarizeCatalogPrice(product) : null;
  const quantity = product ? catalogProductQuantity(product) : 0;

  useEffect(() => {
    if (product) headingRef.current?.focus({ preventScroll: true });
  }, [product]);

  useEffect(() => {
    if (!product?.title) return;
    document.title = t('catalog.detailDocumentTitle', { name: product.title, app: t('common.appName') });
  }, [product?.title, t]);

  const handleInventoryAdjustment = async (variantId: string, delta: number, reason: string) => {
    if (!product) return;
    await inventoryAdjustment.mutateAsync({ id: product.id, variantId, delta, reason });
    setNotice(t('catalog.adjustmentSaved'));
    setInventoryProduct(null);
  };

  const handleDelete = async () => {
    if (!product) return;
    setActionError('');
    try {
      await deleteProduct.mutateAsync(product.id);
      navigate(CATALOG_PATH, { replace: true });
    } catch (error) {
      setActionError(error instanceof ApiError
        ? withRequestId(t('catalog.productDeleteFailed'), error, t('catalog.requestId'))
        : t('catalog.productDeleteFailed'));
    } finally {
      setIsDeleteOpen(false);
    }
  };

  if (productQuery.isLoading) {
    return (
      <div role="status" aria-busy="true" className={`${PAGE_WIDTH_CLASSES.detail} space-y-6`}>
        <span className="sr-only">{t('common.loading')}</span>
        <Skeleton className="h-8 w-64 rounded-xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (productQuery.error || !product) {
    const isNotFound = !product && (!productQuery.error || (productQuery.error instanceof ApiError && productQuery.error.status === 404));
    return (
      <div className={`${PAGE_WIDTH_CLASSES.form} space-y-4`}>
        <h1 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-[var(--color-text)] outline-none">
          {isNotFound ? t('catalog.productNotFound') : t('catalog.productLoadError')}
        </h1>
        <ErrorState
          error={productQuery.error}
          title={isNotFound ? t('catalog.productNotFound') : t('catalog.productLoadError')}
          message={isNotFound ? t('catalog.productNotFoundDesc') : t('catalog.productLoadErrorDesc')}
          {...(productQuery.error && !isNotFound ? { onRetry: () => void productQuery.refetch() } : {})}
        />
        <BackButton fallback={CATALOG_PATH} label={t('catalog.backToCatalog')} />
      </div>
    );
  }

  const categoryName = taxonomyQuery.data?.categories.find((category) => category.id === product.categoryId)?.name;
  const collectionNames = product.collectionIds
    .map((collectionId) => taxonomyQuery.data?.collections.find((collection) => collection.id === collectionId)?.name)
    .filter((name): name is string => Boolean(name));

  return (
    <div className={`${PAGE_WIDTH_CLASSES.detail} space-y-6 pb-20`}>
      <CatalogInventoryDialog
        product={inventoryProduct}
        onClose={() => setInventoryProduct(null)}
        onSave={handleInventoryAdjustment}
      />
      <Dialog
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        title={t('catalog.confirmDeleteTitle')}
        description={t('catalog.confirmDeleteMessage', { name: product.title })}
        maxWidth="sm"
        dismissible={false}
      >
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row">
          <Button variant="danger" onClick={() => void handleDelete()} isLoading={deleteProduct.isPending} className="sm:flex-1">
            <Icon name="Trash2" size={16} /> {t('catalog.confirmDelete')}
          </Button>
          <Button variant="secondary" onClick={() => setIsDeleteOpen(false)} className="sm:flex-1">
            <Icon name="X" size={16} /> {t('catalog.cancel')}
          </Button>
        </div>
      </Dialog>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <BackButton fallback={CATALOG_PATH} label={t('catalog.backToCatalog')} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold text-[var(--color-text)] outline-none break-words">
                {product.title}
              </h1>
              <Badge variant={catalogStatusBadgeVariant(product.status)}>{statusLabel(product.status)}</Badge>
              {role === 'viewer' && <Badge variant="warning">{t('catalog.readOnly')}</Badge>}
            </div>
            <p className="text-xs text-[var(--color-text-muted)]">{t('catalog.detailSubtitle')}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {canEdit && (
            <LinkButton to={catalogProductEditPath(product.id)} variant="primary" size="md" className="text-sm">
              <Icon name="SquarePen" size={16} />
              <span>{t('catalog.editProductAction')}</span>
            </LinkButton>
          )}
          {canEdit && product.trackInventory && (
            <Button variant="outline" size="md" onClick={() => setInventoryProduct(product)} className="text-sm">
              <Icon name="PackagePlus" size={16} />
              <span>{t('catalog.adjustInventory')}</span>
            </Button>
          )}
          {canDelete && (
            <Button variant="danger" size="md" onClick={() => setIsDeleteOpen(true)} className="text-sm">
              <Icon name="Trash2" size={16} />
              <span>{t('catalog.deleteForever')}</span>
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <p role="status" aria-live="polite" className="rounded-xl border border-[var(--color-success-text)]/30 bg-[var(--color-success-bg)] p-3 text-sm text-[var(--color-success-text)]">
          {notice}
        </p>
      )}
      {actionError && (
        <p role="alert" className="rounded-xl border border-[var(--color-danger)]/30 bg-[var(--color-danger-bg)] p-3 text-sm text-[var(--color-danger-text)]">
          {actionError}
        </p>
      )}

      <div className={RESPONSIVE_GRID.split}>
        <div className="lg:col-span-2 space-y-6">
          <Card className="p-5 space-y-3">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <Icon name="FileText" size={18} className="text-[var(--color-primary)]" />
              <span>{t('catalog.description')}</span>
            </h2>
            {product.descriptionHtml ? (
              <SafeHtml html={product.descriptionHtml} />
            ) : (
              <p className="text-sm text-[var(--color-text-muted)]">{t('catalog.noDescription')}</p>
            )}
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <Icon name="Boxes" size={18} className="text-[var(--color-primary)]" />
              <span>{t('catalog.variants')}</span>
            </h2>
            <ul className="divide-y divide-[var(--color-border)]">
              {product.variants.map((variant) => (
                <li key={variant.id} className="py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--color-text)] break-words">{variant.title}</p>
                    <p className="text-xs text-[var(--color-text-muted)]">
                      {variant.sku || t('catalog.noSku')}
                      {variant.options.length > 0 ? `${t('catalog.optionSeparator')}${variant.options.join(t('catalog.optionSeparator'))}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-sm">
                    <MoneyText amount={variant.priceCop} size="sm" className="font-bold" />
                    <Badge variant={variant.quantity === 0 ? 'warning' : 'neutral'}>
                      {t('catalog.stockUnits', { count: variant.quantity })}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <Icon name="Tags" size={18} className="text-[var(--color-primary)]" />
              <span>{t('catalog.organizeProduct')}</span>
            </h2>
            <dl className={`${RESPONSIVE_GRID.form} text-sm`}>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">{t('catalog.category')}</dt>
                <dd className="text-[var(--color-text)]">{categoryName ?? t('catalog.noCategory')}</dd>
              </div>
              <div className="space-y-1">
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">{t('catalog.collections')}</dt>
                <dd className="text-[var(--color-text)]">{collectionNames.length > 0 ? collectionNames.join(', ') : t('catalog.noCollections')}</dd>
              </div>
              <div className="space-y-1 sm:col-span-2">
                <dt className="text-xs font-medium text-[var(--color-text-muted)]">{t('catalog.tags')}</dt>
                <dd className="flex flex-wrap gap-1">
                  {product.tags.length > 0
                    ? product.tags.map((tag) => <Badge key={tag} variant="neutral" className="text-xs font-normal">{tag}</Badge>)
                    : <span className="text-[var(--color-text-muted)]">{t('catalog.noTags')}</span>}
                </dd>
              </div>
            </dl>
          </Card>

          {(product.seoTitle || product.seoDescription) && (
            <Card className="p-5 space-y-3">
              <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
                <Icon name="Search" size={18} className="text-[var(--color-primary)]" />
                <span>{t('catalog.searchPreview')}</span>
              </h2>
              {product.seoTitle && <p className="font-semibold text-[var(--color-text)]">{product.seoTitle}</p>}
              {product.seoDescription && <p className="text-sm text-[var(--color-text-muted)]">{product.seoDescription}</p>}
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="p-5 space-y-4">
            <h2 className="font-semibold text-base text-[var(--color-text)] flex items-center gap-2 border-b border-[var(--color-border)] pb-2">
              <Icon name="ChartNoAxesColumn" size={18} className="text-[var(--color-primary)]" />
              <span>{t('catalog.summary')}</span>
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[var(--color-text-muted)]">{t('catalog.price')}</span>
                <span className="flex items-baseline gap-1 font-bold text-[var(--color-text)]">
                  {price?.isFrom && <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('catalog.priceFrom')}</span>}
                  <MoneyText amount={price?.amount ?? 0} size="lg" mode="exact" />
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--color-text-muted)]">{t('catalog.stock')}</span>
                <span className="font-semibold text-[var(--color-text)]">
                  {product.trackInventory ? t('catalog.stockUnits', { count: quantity }) : t('catalog.inventoryTrackingOff')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--color-text-muted)]">{t('catalog.status')}</span>
                <Badge variant={catalogStatusBadgeVariant(product.status)}>{statusLabel(product.status)}</Badge>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--color-text-muted)]">{t('catalog.createdAt')}</span>
                <span className="text-[var(--color-text)]">{formatDate(product.createdAt)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[var(--color-text-muted)]">{t('catalog.updatedAt')}</span>
                <span className="text-[var(--color-text)]">{formatDate(product.updatedAt)}</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
