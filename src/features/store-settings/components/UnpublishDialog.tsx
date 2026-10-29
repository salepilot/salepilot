import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { Dialog, Button } from '@/shared/ui';

interface UnpublishDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoading: boolean;
}

export const UnpublishDialog: React.FC<UnpublishDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading,
}) => {
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="¿Despublicar tu tienda virtual?"
      maxWidth="md"
    >
      <div className="space-y-4 pt-2">
        <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-bold">Aviso importante: </span>
            <span>
              Al despublicar la tienda, los visitantes que ingresen a tu URL verán una pantalla de "En preparación" y no podrán realizar pedidos hasta que la vuelvas a publicar.
            </span>
          </div>
        </div>

        <p className="text-xs text-[var(--color-text-muted)]">
          Toda tu configuración, métodos de pago y catálogo se conservarán intactos en este panel.
        </p>

        <div className="pt-3 flex items-center justify-end gap-2 border-t border-[var(--color-border)]">
          <Button type="button" variant="ghost" onClick={onClose} disabled={isLoading}>
            Cancelar
          </Button>
          <Button
            type="button"
            variant="danger"
            onClick={onConfirm}
            isLoading={isLoading}
          >
            Sí, despublicar
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
