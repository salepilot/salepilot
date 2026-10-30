import React from 'react';
import type { CatalogProduct } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { Icon, IconButton } from '@/shared/ui';

interface CatalogProductActionsProps {
  product: CatalogProduct;
  canDelete: boolean;
  onEdit: (product: CatalogProduct) => void;
  onAdjustInventory: (product: CatalogProduct) => void;
  onDelete: (product: CatalogProduct) => void;
}

/** Acciones repetidas por producto: solo icono (44×44) con nombre accesible. */
export const CatalogProductActions: React.FC<CatalogProductActionsProps> = ({
  product,
  canDelete,
  onEdit,
  onAdjustInventory,
  onDelete,
}) => {
  const { t } = useTranslation();
  const editLabel = t('catalog.editProduct', { name: product.title });
  const inventoryLabel = t('catalog.adjustInventoryOf', { name: product.title });
  const deleteLabel = t('catalog.deleteProduct', { name: product.title });
  return (
    <div className="flex items-center justify-end gap-2">
      <IconButton variant="outline" onClick={() => onEdit(product)} aria-label={editLabel} title={editLabel}>
        <Icon name="SquarePen" size={16} />
      </IconButton>
      {product.trackInventory && (
        <IconButton variant="outline" onClick={() => onAdjustInventory(product)} aria-label={inventoryLabel} title={inventoryLabel}>
          <Icon name="PackagePlus" size={16} />
        </IconButton>
      )}
      {canDelete && (
        <IconButton variant="danger" onClick={() => onDelete(product)} aria-label={deleteLabel} title={deleteLabel}>
          <Icon name="Trash2" size={16} />
        </IconButton>
      )}
    </div>
  );
};
