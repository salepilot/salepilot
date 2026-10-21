import { useState, useRef } from 'react';
import Papa from 'papaparse';
import { ProductModal } from '../components/ProductModal';
import { Product } from '../types/api';
import { useTheme } from '../context/ThemeContext';
import { useRBAC } from '../hooks/useRBAC';
import { PlanGateModal } from '../components/PlanGateModal';
import { Button, Card, Badge, Skeleton, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui';
import { Plus, Upload, RefreshCw, Trash2, Edit, LayoutGrid, List, Lock } from 'lucide-react';

export const Catalog = () => {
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
  const { currency, exchangeRate } = useTheme();
  const { role, checkPermission } = useRBAC();

  const currencySymbols: Record<string, string> = { USD: '$', EUR: '€', MXN: '$', COP: '$' };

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

  const canEdit = checkPermission('edit_catalog').allowed;
  const canDelete = checkPermission('delete_product').allowed;

  return (
    <div className="space-y-6 pb-20">
      <ProductModal isOpen={isModalOpen} onClose={() => {setIsModalOpen(false); setEditingProduct(undefined);}} onSave={handleSave} product={editingProduct} />
      <PlanGateModal 
        isOpen={gateModal.open} 
        onClose={() => setGateModal({ ...gateModal, open: false })} 
        requiredPlanName={gateModal.requiredPlan}
        featureName={gateModal.feature}
      />
      <input type="file" ref={fileInputRef} onChange={handleFileUpload} accept=".csv" className="hidden" />
      
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">Catálogo de Productos</h1>
            {role === 'viewer' && (
              <Badge variant="warning" className="flex items-center gap-1">
                <Lock size={11} /> Solo Lectura
              </Badge>
            )}
          </div>
          <p className="text-sm text-gray-500">Gestiona tu inventario, precios e integraciones de canal</p>
        </div>
        
        <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <Button 
              variant="outline"
              isLoading={isSyncing} 
              onClick={handleSyncOdoo}
              className="flex-1 sm:flex-none"
            >
              <RefreshCw size={16} className={isSyncing ? 'animate-spin' : ''} /> 
              <span>{isSyncing ? 'Sincronizando...' : 'Odoo'}</span>
            </Button>
            
            {canEdit && (
              <Button 
                variant="outline" 
                onClick={() => fileInputRef.current?.click()} 
                className="flex-1 sm:flex-none"
              >
                <Upload size={16} /> <span>CSV</span>
              </Button>
            )}

            {canEdit ? (
              <Button 
                variant="primary" 
                onClick={handleNewProductClick} 
                className="flex-1 sm:flex-none"
              >
                <Plus size={16} /> <span>Nuevo</span>
              </Button>
            ) : (
              <div className="text-xs text-gray-400 self-center hidden sm:block italic px-2">
                Modo lectura (Viewer)
              </div>
            )}
        </div>
      </div>

      {/* Search Bar & View Mode Toggle */}
      <Card className="p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
        <input 
          type="text" 
          placeholder="Buscar por nombre o SKU..." 
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full sm:flex-1 p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm" 
        />
        <div className="flex items-center gap-1 bg-gray-100 p-1 rounded-xl self-end sm:self-auto">
          <button
            onClick={() => setViewMode('cards')}
            className={`p-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${viewMode === 'cards' ? 'bg-white text-primary shadow-xs' : 'text-gray-500 hover:text-gray-800'}`}
            title="Vista de Tarjetas"
          >
            <LayoutGrid size={16} />
            <span className="hidden sm:inline">Tarjetas</span>
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={`p-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${viewMode === 'table' ? 'bg-white text-primary shadow-xs' : 'text-gray-500 hover:text-gray-800'}`}
            title="Vista de Tabla"
          >
            <List size={16} />
            <span className="hidden sm:inline">Tabla</span>
          </button>
        </div>
      </Card>

      {/* Loading Skeleton Pattern */}
      {isSyncing ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <Card key={n} className="space-y-4">
              <div className="flex items-start gap-3">
                <Skeleton variant="circular" className="w-12 h-12 flex-shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton variant="text" className="w-20 h-3" />
                  <Skeleton variant="text" className="w-3/4 h-5" />
                  <Skeleton variant="rectangular" className="w-16 h-5 rounded-full" />
                </div>
              </div>
              <div className="pt-3 border-t border-gray-100 flex justify-between items-center">
                <div className="space-y-1">
                  <Skeleton variant="text" className="w-12 h-3" />
                  <Skeleton variant="text" className="w-24 h-6" />
                </div>
                <div className="flex gap-2">
                  <Skeleton variant="rectangular" className="w-16 h-8 rounded-xl" />
                  <Skeleton variant="rectangular" className="w-10 h-8 rounded-xl" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : viewMode === 'cards' ? (
        /* Mobile-First Product Cards Grid */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProducts.map(p => (
            <Card key={p.id} className="flex flex-col justify-between space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-12 h-12 rounded-xl bg-indigo-50 text-primary flex items-center justify-center font-bold text-lg flex-shrink-0">
                  {p.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{p.sku}</span>
                  <h3 className="font-bold text-base text-gray-900 truncate">{p.name}</h3>
                  <div className="mt-1">
                    <Badge variant={p.stock > 10 ? 'success' : 'warning'}>
                      Stock: {p.stock}
                    </Badge>
                  </div>
                </div>
              </div>
              
              <div className="flex justify-between items-center pt-3 border-t border-gray-50">
                <div>
                  <p className="text-[11px] text-gray-400 uppercase font-semibold">Precio</p>
                  <p className="text-lg font-extrabold text-primary">{currencySymbols[currency]}{(p.price * exchangeRate).toLocaleString()}</p>
                </div>
                
                <div className="flex gap-2">
                  {canEdit && (
                    <Button 
                      variant="outline"
                      onClick={() => handleEditClick(p)} 
                      className="!py-1.5 !px-2.5 text-xs text-primary bg-indigo-50 border-transparent hover:bg-indigo-100"
                    >
                      <Edit size={14} /> <span>Editar</span>
                    </Button>
                  )}
                  {canDelete && (
                    <Button 
                      variant="outline"
                      onClick={() => handleDelete(p.id)} 
                      className="!py-1.5 !px-2.5 text-xs text-red-600 bg-red-50 border-transparent hover:bg-red-100"
                    >
                      <Trash2 size={14} />
                    </Button>
                  )}
                  {!canEdit && (
                    <Badge variant="neutral" className="text-[10px]">Solo Lectura</Badge>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        /* Centralized Mobile-First Table View */
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Producto</TableHead>
              <TableHead>SKU</TableHead>
              <TableHead>Stock</TableHead>
              <TableHead>Precio</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredProducts.map(p => (
              <TableRow key={p.id}>
                <TableCell className="font-semibold text-gray-900 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-indigo-50 text-primary flex items-center justify-center font-bold text-xs flex-shrink-0">
                    {p.name.charAt(0)}
                  </div>
                  <span>{p.name}</span>
                </TableCell>
                <TableCell className="font-mono text-xs text-gray-500">{p.sku}</TableCell>
                <TableCell>
                  <Badge variant={p.stock > 10 ? 'success' : 'warning'}>
                    {p.stock} un.
                  </Badge>
                </TableCell>
                <TableCell className="font-bold text-primary">
                  {currencySymbols[currency]}{(p.price * exchangeRate).toLocaleString()}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex gap-1.5 justify-end">
                    {canEdit && (
                      <Button 
                        variant="outline"
                        onClick={() => handleEditClick(p)} 
                        className="!py-1.5 !px-2.5 text-xs text-primary bg-indigo-50 border-transparent hover:bg-indigo-100"
                      >
                        <Edit size={14} />
                      </Button>
                    )}
                    {canDelete && (
                      <Button 
                        variant="outline"
                        onClick={() => handleDelete(p.id)} 
                        className="!py-1.5 !px-2.5 text-xs text-red-600 bg-red-50 border-transparent hover:bg-red-100"
                      >
                        <Trash2 size={14} />
                      </Button>
                    )}
                    {!canEdit && (
                      <Badge variant="neutral" className="text-[10px]">Lectura</Badge>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
};
