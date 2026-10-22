import { ProductModal } from '../components/ProductModal';
import { useTheme } from '../context/ThemeContext';
import { PlanGateModal } from '../components/PlanGateModal';
import { Button, Card, Badge, Skeleton, Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui';
import { Plus, Upload, RefreshCw, Trash2, Edit, LayoutGrid, List, Lock } from 'lucide-react';
import { useCatalog } from '../hooks/useCatalog';

export const Catalog = () => {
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

  const { currency, exchangeRate } = useTheme();
  const currencySymbols: Record<string, string> = { USD: '$', EUR: '€', MXN: '$', COP: '$' };
  const symbol = currencySymbols[currency] || '$';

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

            {canEdit && (
              <Button onClick={handleNewProductClick} className="flex-1 sm:flex-none">
                <Plus size={16} /> <span>Nuevo Producto</span>
              </Button>
            )}
        </div>
      </div>

      {/* Filters and View Toggles */}
      <div className="flex flex-col sm:flex-row justify-between gap-4 bg-white p-4 rounded-2xl border border-gray-100 shadow-xs">
        <input 
          type="text" 
          placeholder="Buscar por nombre o SKU..." 
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full sm:w-80 px-4 py-2 text-sm rounded-xl border border-gray-200 focus:outline-hidden focus:ring-2 focus:ring-primary/20 bg-gray-50"
        />

        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button 
            onClick={() => setViewMode('cards')}
            className={`p-2 rounded-xl transition-colors ${viewMode === 'cards' ? 'bg-indigo-50 text-primary' : 'text-gray-400 hover:bg-gray-100'}`}
          >
            <LayoutGrid size={18} />
          </button>
          <button 
            onClick={() => setViewMode('table')}
            className={`p-2 rounded-xl transition-colors ${viewMode === 'table' ? 'bg-indigo-50 text-primary' : 'text-gray-400 hover:bg-gray-100'}`}
          >
            <List size={18} />
          </button>
        </div>
      </div>

      {/* Products Display */}
      {filteredProducts.length === 0 ? (
        <Card className="p-12 text-center text-gray-400">
          No se encontraron productos en el inventario.
        </Card>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredProducts.map(p => {
            const convertedPrice = (p.price * exchangeRate).toFixed(2);
            return (
              <Card key={p.id} className="p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-xs font-mono font-medium text-gray-400 bg-gray-100 px-2 py-0.5 rounded-md">
                      {p.sku}
                    </span>
                    <Badge variant={p.stock > 10 ? 'success' : 'warning'}>
                      Stock: {p.stock}
                    </Badge>
                  </div>
                  <h3 className="font-bold text-gray-900 text-base mb-1">{p.name}</h3>
                  <p className="text-xl font-bold text-primary mb-4">
                    {symbol}{convertedPrice} <span className="text-xs font-normal text-gray-400">{currency}</span>
                  </p>
                </div>

                {canEdit && (
                  <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                    <Button variant="outline" size="sm" onClick={() => handleEditClick(p)}>
                      <Edit size={14} /> Editar
                    </Button>
                    {canDelete && (
                      <Button variant="danger" size="sm" onClick={() => handleDelete(p.id)}>
                        <Trash2 size={14} />
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>SKU</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Precio</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map(p => {
                const convertedPrice = (p.price * exchangeRate).toFixed(2);
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono font-medium text-xs text-gray-500">{p.sku}</TableCell>
                    <TableCell className="font-semibold text-gray-900">{p.name}</TableCell>
                    <TableCell className="font-bold text-primary">{symbol}{convertedPrice} {currency}</TableCell>
                    <TableCell>
                      <Badge variant={p.stock > 10 ? 'success' : 'warning'}>
                        {p.stock} unids
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      {canEdit && (
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" size="sm" onClick={() => handleEditClick(p)}>
                            <Edit size={14} />
                          </Button>
                          {canDelete && (
                            <Button variant="danger" size="sm" onClick={() => handleDelete(p.id)}>
                              <Trash2 size={14} />
                            </Button>
                          )}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
};
