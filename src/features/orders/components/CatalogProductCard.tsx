import React from 'react';
import { Link } from 'react-router-dom';
import type { CatalogCollection, CatalogProduct } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { Badge, Card, Checkbox, MoneyText } from '@/shared/ui';
import { ProductImage } from '@/shared/ui/commerce/atoms';
import { summarizeCatalogPrice, catalogProductQuantity } from '../api/catalogPricing';
import { CatalogProductActions } from './CatalogProductActions';
import { catalogStatusBadgeVariant, useCatalogStatusLabel } from './catalogStatus';
import { catalogProductPath } from '../pages/catalog.paths';

interface CatalogProductCardProps {
  product: CatalogProduct;
  categoryName: string;
  collections: CatalogCollection[];
  selected: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onToggle: (id: string) => void;
  onEdit: (product: CatalogProduct) => void;
  onAdjustInventory: (product: CatalogProduct) => void;
  onDelete: (product: CatalogProduct) => void;
}

export const CatalogProductCard: React.FC<CatalogProductCardProps> = ({
  product,
  categoryName,
  collections,
  selected,
  canEdit,
  canDelete,
  onToggle,
  onEdit,
  onAdjustInventory,
  onDelete,
}) => {
  const { t } = useTranslation();
  const statusLabel = useCatalogStatusLabel();
  const price = summarizeCatalogPrice(product);
  const quantity = catalogProductQuantity(product);
  const image = product.images[0];
  return (
    <Card className="flex min-w-0 flex-col justify-between overflow-hidden p-0">
      <div className="space-y-3 p-4">
        <ProductImage
          src={image?.url ?? ''}
          alt={image?.altText || t('catalog.productImageAlt', { name: product.title })}
          aspectRatio="video"
          className="rounded-xl"
        />
        <div className="flex items-start justify-between gap-3">
          {canEdit ? (
            <Checkbox
              checked={selected}
              onChange={() => onToggle(product.id)}
              aria-label={t('catalog.selectProduct', { name: product.title })}
            />
          ) : <span />}
          <Badge variant={catalogStatusBadgeVariant(product.status)}>{statusLabel(product.status)}</Badge>
        </div>
        <div>
          <h2 className="font-bold text-[var(--color-text)]">
            <Link
              to={catalogProductPath(product.id)}
              className="rounded underline-offset-2 hover:text-[var(--color-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
            >
              {product.title}
            </Link>
          </h2>
          <p className="mt-1 text-xs text-[var(--color-text-muted)]">{product.variants[0]?.sku || t('catalog.noSku')}</p>
        </div>
        <div className="flex items-baseline gap-1.5 text-[var(--color-primary)]">
          {price.isFrom && <span className="text-xs font-medium text-[var(--color-text-muted)]">{t('catalog.priceFrom')}</span>}
          <MoneyText amount={price.amount} size="lg" className="font-bold" />
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="neutral">{categoryName}</Badge>
          {product.collectionIds.map((collectionId) => {
            const collection = collections.find((item) => item.id === collectionId);
            return collection ? <Badge key={collection.id} variant="info">{collection.name}</Badge> : null;
          })}
          <Badge variant={product.trackInventory && quantity === 0 ? 'warning' : 'neutral'}>
            {product.trackInventory ? t('catalog.stockUnits', { count: quantity }) : t('catalog.inventoryTrackingOff')}
          </Badge>
        </div>
      </div>
      {canEdit && (
        <div className="border-t border-[var(--color-border)] px-4 py-2">
          <CatalogProductActions
            product={product}
            canDelete={canDelete}
            onEdit={onEdit}
            onAdjustInventory={onAdjustInventory}
            onDelete={onDelete}
          />
        </div>
      )}
    </Card>
  );
};
