import { useState, useRef } from 'react';
import Papa from 'papaparse';
import { Product } from '../types/api';
import { useRBAC } from './useRBAC';

export const useCatalog = () => {
  const [products, setProducts] = useState<Product[]>([
    { id: '1', name: 'Suscripción Premium', sku: 'SUB-001', price: 99.00, stock: 100 },
    { id: '2', name: 'Pack Automatización WhatsApp', sku: 'WAT-002', price: 150.00, stock: 45 }
  ]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | undefined>();
  const [searchTerm, setSearchTerm] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [gateModal, setGateModal] = useState<{ open: boolean; requiredPlan: string; feature: string }>({
    open: false,
    requiredPlan: 'Pro',
    feature: 'la Sincronización con Odoo ERP'
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { role, checkPermission } = useRBAC();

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
      alert(perm.reason || 'Solo administradores pueden eliminar productos.');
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
      alert(perm.reason);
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
      alert(perm.reason || 'El rol Visualizador no tiene permisos de edición.');
      return;
    }
    setEditingProduct(undefined);
    setIsModalOpen(true);
  };

  const handleEditClick = (p: Product) => {
    const perm = checkPermission('edit_catalog');
    if (!perm.allowed) {
      alert(perm.reason || 'El rol Visualizador no tiene permisos de edición.');
      return;
    }
    setEditingProduct(p);
    setIsModalOpen(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const perm = checkPermission('edit_catalog');
    if (!perm.allowed) {
      alert(perm.reason || 'El rol Visualizador no puede importar catálogos.');
      return;
    }

    const file = e.target.files?.[0];
    if (file) {
      Papa.parse(file, {
        header: true,
        complete: (results: Papa.ParseResult<Product>) => {
          const newProducts = results.data as Product[];
          setProducts([...products, ...newProducts.map(p => ({ ...p, id: Math.random().toString(), price: Number(p.price), stock: Number(p.stock) }))]);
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
