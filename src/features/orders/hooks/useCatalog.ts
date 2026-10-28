import { useState, useRef, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import Papa from 'papaparse';
import type { Product } from '@/shared/api';
import { useRBAC } from '@/shared/entitlements';
import { useTranslation } from '@/shared/i18n';

export const useCatalog = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const searchTerm = useMemo(() => searchParams.get('q') || '', [searchParams]);
  const viewMode = useMemo(() => (searchParams.get('view') === 'table' ? 'table' : 'cards'), [searchParams]);

  const setSearchTerm = (term: string) => {
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev);
      if (term) {
        updated.set('q', term);
      } else {
        updated.delete('q');
      }
      return updated;
    }, { replace: true });
  };

  const setViewMode = (mode: 'cards' | 'table') => {
    setSearchParams((prev) => {
      const updated = new URLSearchParams(prev);
      if (mode === 'table') {
        updated.set('view', 'table');
      } else {
        updated.delete('view');
      }
      return updated;
    }, { replace: true });
  };

  const [products, setProducts] = useState<Product[]>([
    { id: '1', name: 'Suscripción Premium', sku: 'SUB-001', price: 99.00, stock: 100 },
    { id: '2', name: 'Pack Automatización WhatsApp', sku: 'WAT-002', price: 150.00, stock: 45 }
  ]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | undefined>();
  const [isSyncing, setIsSyncing] = useState(false);
  const [gateModal, setGateModal] = useState<{ open: boolean; requiredPlan: string; feature: string }>({
    open: false,
    requiredPlan: 'Pro',
    feature: 'la Sincronización con Odoo ERP'
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { role, checkPermission } = useRBAC();
  const { t } = useTranslation();
  const denialText = (key: Parameters<typeof t>[0] | undefined): string => t(key ?? 'entitlements.reasons.noRole');

  const handleSave = (product: Product) => {
    if (editingProduct) {
      setProducts(products.map(p => p.id === product.id ? product : p));
    } else {
      setProducts([...products, { ...product, id: Math.random().toString() }]);
    }
  };

  const handleDelete = (id: string) => {
    const perm = checkPermission('delete_product');
    if (!perm.allowed) {
      alert(denialText(perm.reasonKey));
      return;
    }
    setProducts(products.filter(p => p.id !== id));
  };

  const handleSyncOdoo = () => {
    const perm = checkPermission('sync_odoo');
    if (!perm.allowed) {
      if (perm.isPlanRestricted) {
        setGateModal({
          open: true,
          requiredPlan: perm.requiredPlan || 'Pro',
          feature: 'la Sincronización Automática con Odoo ERP'
        });
        return;
      }
      alert(denialText(perm.reasonKey));
      return;
    }

    setIsSyncing(true);
    setTimeout(() => {
      setIsSyncing(false);
    }, 1200);
  };

  const handleNewProductClick = () => {
    const perm = checkPermission('edit_catalog');
    if (!perm.allowed) {
      alert(denialText(perm.reasonKey));
      return;
    }
    setEditingProduct(undefined);
    setIsModalOpen(true);
  };

  const handleEditClick = (p: Product) => {
    const perm = checkPermission('edit_catalog');
    if (!perm.allowed) {
      alert(denialText(perm.reasonKey));
      return;
    }
    setEditingProduct(p);
    setIsModalOpen(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const perm = checkPermission('edit_catalog');
    if (!perm.allowed) {
      alert(denialText(perm.reasonKey));
      return;
    }

    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert('El archivo supera el tamaño máximo permitido (5MB).');
        return;
      }
      if (!file.name.endsWith('.csv') && file.type !== 'text/csv' && file.type !== 'application/vnd.ms-excel') {
        alert('Formato de archivo inválido. Solo se permiten archivos .csv.');
        return;
      }
      Papa.parse(file, {
        complete: (results) => {
          const rows = Array.isArray(results.data) ? results.data : [];
          const validProducts: Product[] = rows
            .filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null)
            .map((p) => ({
              id: typeof p['id'] === 'string' && p['id'] ? p['id'] : Math.random().toString(),
              name: typeof p['name'] === 'string' ? p['name'] : 'Producto CSV',
              sku: typeof p['sku'] === 'string' ? p['sku'] : `SKU-${Date.now()}`,
              price: Number(p['price']) || 0,
              stock: Number(p['stock']) || 0,
            }));
          setProducts((prev) => [...prev, ...validProducts]);
        }
      });
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    p.sku.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return {
    products,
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
    canEdit: checkPermission('edit_catalog').allowed,
    canDelete: checkPermission('delete_product').allowed,
    handleSave,
    handleDelete,
    handleSyncOdoo,
    handleNewProductClick,
    handleEditClick,
    handleFileUpload,
  };
};
