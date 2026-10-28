import React, { useState } from 'react';
import { Dialog, Button, Input } from '@/shared/ui';
import { useDeleteContact } from '../api/useContactMutations';
import { ContactViewModel } from '../api/mappers';
import { AlertTriangle, Trash2, CheckCircle2 } from 'lucide-react';

interface DeleteContactDataDialogProps {
  contact: ContactViewModel;
  isOpen: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}

export const DeleteContactDataDialog: React.FC<DeleteContactDataDialogProps> = ({
  contact,
  isOpen,
  onClose,
  onDeleted,
}) => {
  const deleteMutation = useDeleteContact();
  const [step, setStep] = useState<1 | 2>(1);
  const [confirmationInput, setConfirmationInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const resetState = () => {
    setStep(1);
    setConfirmationInput('');
    setStatusMsg(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleDelete = async () => {
    if (confirmationInput.trim() !== 'ELIMINAR') return;

    try {
      await deleteMutation.mutateAsync(contact.id);
      setStatusMsg('Supresión de datos ejecutada y registrada correctamente.');
      setTimeout(() => {
        handleClose();
        onDeleted?.();
      }, 1500);
    } catch {
      setStatusMsg('Error al ejecutar la supresión de datos.');
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={handleClose}
      title="Supresión de Datos Personales (Derecho ARCO / Habeas Data)"
    >
      <div className="space-y-4 text-sm text-[var(--color-text)]">
        {statusMsg ? (
          <div className="p-4 bg-[var(--color-success-bg)] text-[var(--color-success-text)] rounded-xl flex items-center gap-2">
            <CheckCircle2 size={18} />
            <p className="font-medium text-xs">{statusMsg}</p>
          </div>
        ) : step === 1 ? (
          <>
            <div className="p-3 bg-[var(--color-warning-bg)] border border-amber-200 text-[var(--color-warning-text)] rounded-xl flex items-start gap-2.5">
              <AlertTriangle size={20} className="text-[var(--color-warning-text)] shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-semibold">Advertencia de Supresión Permanente</p>
                <p>
                  Esta acción anonimizará y eliminará permanentemente la información personal
                  asociada a <strong>{contact.name}</strong> (teléfono, correo, notas internas) en cumplimiento de la Ley 1581 de 2012.
                </p>
              </div>
            </div>

            <p className="text-xs text-[var(--color-text-muted)]">
              Los registros contables de transacciones anteriores se mantendrán anonimizados únicamente para fines legales y tributarios.
            </p>

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-border)]">
              <Button variant="outline" size="sm" onClick={handleClose}>
                Cancelar
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={() => setStep(2)}
                className="flex items-center gap-1"
              >
                <span>Continuar a confirmación</span>
              </Button>
            </div>
          </>
        ) : (
          <>
            <div className="p-3 bg-[var(--color-danger-bg)] border border-red-200 text-red-900 rounded-xl text-xs space-y-2">
              <p className="font-semibold">Confirmación requerida (Paso 2 de 2)</p>
              <p>
                Para confirmar la supresión definitiva de los datos de <strong>{contact.name}</strong>,
                escribe la palabra <strong>ELIMINAR</strong> a continuación:
              </p>
            </div>

            <Input
              value={confirmationInput}
              onChange={(e) => setConfirmationInput(e.target.value)}
              placeholder='Escribe "ELIMINAR"'
              className="text-xs"
              autoFocus
            />

            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--color-border)]">
              <Button variant="outline" size="sm" onClick={() => setStep(1)}>
                Atrás
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={confirmationInput.trim() !== 'ELIMINAR'}
                isLoading={deleteMutation.isPending}
                onClick={() => void handleDelete()}
                className="flex items-center gap-1"
              >
                <Trash2 size={14} />
                <span>Confirmar Supresión Definitiva</span>
              </Button>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
};
