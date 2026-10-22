import { useState } from 'react';
import type { Product } from '@/shared/api';
import { Button } from '@/shared/ui';

export const ProductModal = ({ isOpen, onClose, onSave, product }: { 
    isOpen: boolean; 
    onClose: () => void; 
    onSave: (p: Product) => void;
    product?: Product | undefined;
}) => {
  const [formData, setFormData] = useState<Product>(product || { id: '', name: '', sku: '', price: 0, stock: 0 });
  const [isSaving, setIsSaving] = useState(false);
  if (!isOpen) return null;

  const handleSubmit = () => {
    setIsSaving(true);
    setTimeout(() => {
      onSave(formData);
      setIsSaving(false);
      onClose();
    }, 400);
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-xl">
        <h2 className="text-xl font-bold">{product ? 'Editar Producto' : 'Agregar Producto'}</h2>
        <input type="text" placeholder="Nombre" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm" />
        <input type="text" placeholder="SKU" value={formData.sku} onChange={e => setFormData({...formData, sku: e.target.value})} className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm" />
        <input type="number" placeholder="Precio" value={formData.price} onChange={e => setFormData({...formData, price: Number(e.target.value)})} className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm" />
        <input type="number" placeholder="Stock" value={formData.stock} onChange={e => setFormData({...formData, stock: Number(e.target.value)})} className="w-full p-3 rounded-xl border border-gray-200 outline-none focus:ring-2 focus:ring-primary text-sm" />
        <div className="flex gap-2 pt-2">
            <Button 
              variant="primary" 
              isLoading={isSaving} 
              onClick={handleSubmit} 
              className="flex-1"
            >
              Guardar
            </Button>
            <Button 
              variant="secondary" 
              onClick={onClose} 
              disabled={isSaving}
              className="flex-1"
            >
              Cancelar
            </Button>
        </div>
      </div>
    </div>
  );
};
