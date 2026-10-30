import React from 'react';
import type { CatalogCollection, CatalogProduct } from '@/shared/api';
import { useTableSort } from '@/shared/hooks';
import { useTranslation } from '@/shared/i18n';
import {
  Badge,
  Checkbox,
  MoneyText,
  SortableTableHead,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui';
import { summarizeCatalogPrice, catalogProductQuantity } from '../api/catalogPricing';
import { CatalogProductActions } from './CatalogProductActions';
import { catalogStatusBadgeVariant, useCatalogStatusLabel } from './catalogStatus';

interface CatalogTableProps {
  products: CatalogProduct[];
  collections: CatalogCollection[];
  categoryName: (categoryId: string | null) => string;
  selectedIds: string[];
  allVisibleSelected: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onToggle: (id: string) => void;
  onToggleVisible: () => void;
  onEdit: (product: CatalogProduct) => void;
  onAdjustInventory: (product: CatalogProduct) => void;
  onDelete: (product: CatalogProduct) => void;
}

/** Claves de orden (identificadores, no texto visible). */
const SORT_KEYS = { name: 'title', sku: 'sku', price: 'price', stock: 'stock', status: 'status' } as const;

const NAME_BUTTON_CLASSES =
  'rounded text-left font-semibold text-[var(--color-text)] underline-offset-2 hover:text-[var(--color-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]';

export const CatalogTable: React.FC<CatalogTableProps> = ({
  products,
  collections,
  categoryName,
  selectedIds,
  allVisibleSelected,
  canEdit,
  canDelete,
  onToggle,
  onToggleVisible,
  onEdit,
  onAdjustInventory,
  onDelete,
}) => {
  const { t } = useTranslation();
  const statusLabel = useCatalogStatusLabel();
  const { toggleSort, ariaSort, sortRows } = useTableSort();

  // Se ordena lo cargado; el orden del servidor llegará cuando el contrato exponga `sort`.
  const rows = sortRows(products, {
    [SORT_KEYS.name]: (product) => product.title,
    [SORT_KEYS.sku]: (product) => product.variants[0]?.sku,
    [SORT_KEYS.price]: (product) => summarizeCatalogPrice(product).amount,
    [SORT_KEYS.stock]: (product) => (product.trackInventory ? catalogProductQuantity(product) : null),
    [SORT_KEYS.status]: (product) => statusLabel(product.status),
  });
  const sortable = (key: string, label: string, align?: 'right') => (
    <SortableTableHead sort={ariaSort(key)} onToggle={() => toggleSort(key)} align={align}>{label}</SortableTableHead>
  );

  return (
    <Table density="compact">
      <TableHeader>
        <TableRow>
          {canEdit && (
            <TableHead>
              <Checkbox
                checked={allVisibleSelected}
                onChange={onToggleVisible}
                aria-label={t('catalog.selectedVisibleCount', { count: products.length })}
              />
            </TableHead>
          )}
          {sortable(SORT_KEYS.name, t('catalog.name'))}
          {sortable(SORT_KEYS.sku, t('catalog.sku'))}
          {sortable(SORT_KEYS.price, t('catalog.price'), 'right')}
          {sortable(SORT_KEYS.stock, t('catalog.stock'))}
          {sortable(SORT_KEYS.status, t('catalog.statusName'))}
          <TableHead>{t('catalog.categoryName')}</TableHead>
          <TableHead>{t('catalog.collectionName')}</TableHead>
          {canEdit && <TableHead className="text-right">{t('catalog.actions')}</TableHead>}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((product) => {
          const price = summarizeCatalogPrice(product);
          const collectionNames = product.collectionIds
            .map((id) => collections.find((collection) => collection.id === id)?.name)
            .filter(Boolean)
            .join(', ');
          return (
            <TableRow key={product.id}>
              {canEdit && (
                <TableCell>
                  <Checkbox
                    checked={selectedIds.includes(product.id)}
                    onChange={() => onToggle(product.id)}
                    aria-label={t('catalog.selectProduct', { name: product.title })}
                  />
                </TableCell>
              )}
              <TableCell>
                {canEdit ? (
                  <button type="button" className={NAME_BUTTON_CLASSES} onClick={() => onEdit(product)}>{product.title}</button>
                ) : (
                  <span className="font-semibold text-[var(--color-text)]">{product.title}</span>
                )}
              </TableCell>
              <TableCell className="font-mono text-xs text-[var(--color-text-muted)]">{product.variants[0]?.sku || t('catalog.noSku')}</TableCell>
              <TableCell className="text-right">
                <span className="inline-flex items-baseline justify-end gap-1">
                  {price.isFrom && <span className="text-xs text-[var(--color-text-muted)]">{t('catalog.priceFrom')}</span>}
                  <MoneyText amount={price.amount} size="sm" className="font-bold" />
                </span>
              </TableCell>
              <TableCell>
                {product.trackInventory ? t('catalog.stockUnits', { count: catalogProductQuantity(product) }) : t('catalog.inventoryTrackingOff')}
              </TableCell>
              <TableCell><Badge variant={catalogStatusBadgeVariant(product.status)}>{statusLabel(product.status)}</Badge></TableCell>
              <TableCell>{categoryName(product.categoryId)}</TableCell>
              <TableCell>{collectionNames || t('catalog.noCollections')}</TableCell>
              {canEdit && (
                <TableCell>
                  <CatalogProductActions
                    product={product}
                    canDelete={canDelete}
                    onEdit={onEdit}
                    onAdjustInventory={onAdjustInventory}
                    onDelete={onDelete}
                  />
                </TableCell>
              )}
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};
