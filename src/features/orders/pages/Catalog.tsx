import { useState } from 'react';
import { Plus, Upload, RefreshCw, Trash2, Edit, LayoutGrid, List, Lock } from 'lucide-react';
import type { Product } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { formatCurrencyCOP } from '@/shared/i18n/formatters';
import {
  PlanGateModal,
  Button,
  Card,
  Badge,
  Dialog,
  EmptyState,
  Input,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/shared/ui';
import { ProductModal } from '../components/ProductModal';
import { useCatalog } from '../hooks/useCatalog';

const LOW_STOCK_THRESHOLD = 10;

export const Catalog = () => {
  const { t } = useTranslation();
  const {
    filteredProducts,
    isModalOpen,
    setIsModalOpen,
    editingProduct,
    setEditingProduct,
    searchTerm,
    setSearchTerm,
    isSyncing,
    viewMode,
    setViewMode,
    gateModal,
    setGateModal,
    fileInputRef,
    role,
    canEdit,
    canDelete,
    handleSave,
    handleDelete,
    handleSyncOdoo,
    handleNewProductClick,
    handleEditClick,
    handleFileUpload,
  } = useCatalog();

  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  const confirmDelete = () => {
    if (productToDelete) handleDelete(productToDelete.id);
    setProductToDelete(null);
  };

  const hasSearch = searchTerm.trim() !== '';

  const rowActions = (p: Product) =>
    canEdit && (
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={() => handleEditClick(p)} aria-label={t('catalog.editProduct', { name: p.name })}>
          <Edit size={14} aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">{t('catalog.edit')}</span>
        </Button>
        {canDelete && (
          <Button variant="danger" size="sm" onClick={() => setProductToDelete(p)} aria-label={t('catalog.deleteProduct', { name: p.name })}>
            <Trash2 size={14} aria-hidden="true" />
          </Button>
        )}
      </div>
    );

  return (
    <div className="space-y-6 pb-20">
      <ProductModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingProduct(undefined);
        }}
        onSave={handleSave}
        product={editingProduct}
      />
      <PlanGateModal
        isOpen={gateModal.open}
        onClose={() => setGateModal({ ...gateModal, open: false })}
        requiredPlanName={gateModal.requiredPlan}
        featureName={gateModal.feature}
      />
      <Dialog
        isOpen={productToDelete !== null}
        onClose={() => setProductToDelete(null)}
        title={t('catalog.confirmDeleteTitle')}
        description={t('catalog.confirmDeleteMessage', { name: productToDelete?.name ?? '' })}
        maxWidth="sm"
      >
        <div className="flex gap-2 pt-2">
          <Button variant="danger" onClick={confirmDelete} className="flex-1">
            {t('catalog.confirmDelete')}
          </Button>
          <Button variant="secondary" onClick={() => setProductToDelete(null)} className="flex-1">
            {t('catalog.cancel')}
          </Button>
        </div>
      </Dialog>
      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".csv" className="hidden" tabIndex={-1} aria-hidden="true" />

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-[var(--color-text)]">{t('catalog.title')}</h1>
            {role === 'viewer' && (
              <Badge variant="warning" className="flex items-center gap-1">
                <Lock size={11} aria-hidden="true" /> {t('catalog.readOnly')}
              </Badge>
            )}
          </div>
          <p className="text-sm text-[var(--color-text-muted)]">{t('catalog.subtitle')}</p>
        </div>

        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
          <Button variant="outline" isLoading={isSyncing} onClick={handleSyncOdoo} className="flex-1 sm:flex-none">
            <RefreshCw size={16} className={isSyncing ? 'animate-spin' : ''} aria-hidden="true" />
            <span>{isSyncing ? t('catalog.syncing') : t('catalog.odoo')}</span>
          </Button>

          {canEdit && (
            <Button variant="outline" onClick={() => fileInputRef.current?.click()} className="flex-1 sm:flex-none">
              <Upload size={16} aria-hidden="true" /> <span>{t('catalog.csv')}</span>
            </Button>
          )}

          {canEdit && (
            <Button onClick={handleNewProductClick} className="flex-1 sm:flex-none">
              <Plus size={16} aria-hidden="true" /> <span>{t('catalog.newProduct')}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row justify-between gap-4 bg-[var(--color-surface)] p-4 rounded-2xl border border-[var(--color-border)]">
        <div className="w-full sm:w-80">
          <Input
            type="search"
            aria-label={t('catalog.searchLabel')}
            placeholder={t('catalog.searchPlaceholder')}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div role="group" aria-label={t('catalog.viewMode')} className="flex items-center gap-2 self-end sm:self-auto">
          <Button
            variant={viewMode === 'cards' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={viewMode === 'cards'}
            aria-label={t('catalog.viewCards')}
            onClick={() => setViewMode('cards')}
          >
            <LayoutGrid size={18} aria-hidden="true" />
          </Button>
          <Button
            variant={viewMode === 'table' ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={viewMode === 'table'}
            aria-label={t('catalog.viewTable')}
            onClick={() => setViewMode('table')}
          >
            <List size={18} aria-hidden="true" />
          </Button>
        </div>
      </div>

      {filteredProducts.length === 0 ? (
        <EmptyState
          title={hasSearch ? t('catalog.emptySearch') : t('catalog.empty')}
          {...(hasSearch ? {} : { description: t('catalog.emptyHint') })}
          {...(canEdit && !hasSearch ? { actionLabel: t('catalog.newProduct'), onAction: handleNewProductClick } : {})}
        />
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProducts.map((p) => (
            <Card key={p.id} className="p-5 flex flex-col justify-between">
              <div>
                <div className="flex justify-between items-start mb-2 gap-2">
                  <span className="text-xs font-mono font-medium text-[var(--color-text-muted)] bg-[var(--color-surface-subtle)] px-2 py-0.5 rounded-md">
                    {p.sku}
                  </span>
                  <Badge variant={p.stock > LOW_STOCK_THRESHOLD ? 'success' : 'warning'}>
                    {t('catalog.stockLabel', { count: p.stock })}
                  </Badge>
                </div>
                <h3 className="font-bold text-[var(--color-text)] text-base mb-1">{p.name}</h3>
                <p className="text-xl font-bold text-[var(--color-primary)] mb-4">{formatCurrencyCOP(p.price)}</p>
              </div>
              {canEdit && <div className="pt-3 border-t border-[var(--color-border)]">{rowActions(p)}</div>}
            </Card>
          ))}
        </div>
      ) : (
        <Card className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('catalog.sku')}</TableHead>
                <TableHead>{t('catalog.name')}</TableHead>
                <TableHead>{t('catalog.price')}</TableHead>
                <TableHead>{t('catalog.stock')}</TableHead>
                <TableHead className="text-right">{t('catalog.actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono font-medium text-xs text-[var(--color-text-muted)]">{p.sku}</TableCell>
                  <TableCell className="font-semibold text-[var(--color-text)]">{p.name}</TableCell>
                  <TableCell className="font-bold text-[var(--color-primary)]">{formatCurrencyCOP(p.price)}</TableCell>
                  <TableCell>
                    <Badge variant={p.stock > LOW_STOCK_THRESHOLD ? 'success' : 'warning'}>
                      {t('catalog.stockUnits', { count: p.stock })}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">{rowActions(p)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
};
