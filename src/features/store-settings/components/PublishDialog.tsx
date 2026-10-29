import React from 'react';
import { Globe, AlertTriangle, ArrowRight } from 'lucide-react';
import { Dialog, Button } from '@/shared/ui';

interface PublishDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isLoading: boolean;
  missingRequirements?: Array<{ id: string; title: string; sectionKey: string }> | null;
  onGoToRequirement?: (sectionKey: string) => void;
}

export const PublishDialog: React.FC<PublishDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  isLoading,
  missingRequirements,
  onGoToRequirement,
}) => {
  const hasErrors = missingRequirements && missingRequirements.length > 0;

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={hasErrors ? 'No se puede publicar la tienda (422)' : 'Confirmar Publicación de la Tienda'}
      maxWidth="md"
    >
      <div className="space-y-4 pt-2">
        {hasErrors ? (
          <div className="space-y-3">
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 rounded-xl flex items-start gap-2.5 text-xs text-red-900 dark:text-red-200">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <span className="font-bold">Requisitos pendientes: </span>
                <span>
                  Tu tienda no cumple aún con los requisitos comerciales y legales obligatorios para operar al público.
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {missingRequirements.map((req) => (
                <div
                  key={req.id}
                  className="p-3 bg-[var(--color-surface-subtle)] border border-[var(--color-border)] rounded-xl flex items-center justify-between text-xs"
                >
                  <span className="font-bold text-[var(--color-text)]">{req.title}</span>
                  {onGoToRequirement && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onGoToRequirement(req.sectionKey);
                      }}
                      className="text-[var(--color-primary)] font-bold flex items-center gap-1 hover:underline"
                    >
                      <span>Ir a sección</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <Button type="button" variant="primary" onClick={onClose}>
                Entendido, voy a completarlos
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl flex items-start gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
              <Globe className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <span className="font-bold">¿Qué ocurrirá al publicar? </span>
                <span>
                  Tu tienda virtual quedará visible de inmediato en tu enlace público. Tus clientes podrán explorar el catálogo, agregar al carrito y procesar compras reales.
                </span>
              </div>
            </div>

            <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
              Podrás editar secciones o despublicar la tienda en cualquier momento desde este mismo panel.
            </p>

            <div className="pt-3 flex items-center justify-end gap-2 border-t border-[var(--color-border)]">
              <Button type="button" variant="ghost" onClick={onClose} disabled={isLoading}>
                Cancelar
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={onConfirm}
                isLoading={isLoading}
              >
                Sí, Publicar
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
};
