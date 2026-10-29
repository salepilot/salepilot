import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Dialog, Button } from '@/shared/ui';

interface ConflictDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onReload: () => void;
}

export const ConflictDialog: React.FC<ConflictDialogProps> = ({
  isOpen,
  onClose,
  onReload,
}) => {
  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Conflicto de Edición (409)"
      maxWidth="md"
    >
      <div className="space-y-4 pt-2">
        <div className="p-3.5 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <span className="font-bold">Configuración modificada: </span>
            <span>
              La configuración fue modificada en otra sesión o pestaña por un usuario mientras editabas.
            </span>
          </div>
        </div>

        <p className="text-xs text-[var(--color-text-muted)]">
          Para evitar sobreescribir los cambios de tu equipo, recarga los datos más recientes del servidor.
        </p>

        <div className="pt-3 flex items-center justify-end gap-2 border-t border-[var(--color-border)]">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cerrar
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={onReload}
            className="flex items-center gap-1.5"
            aria-label="Recargar versión del servidor"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Recargar Datos</span>
          </Button>
        </div>
      </div>
    </Dialog>
  );
};
