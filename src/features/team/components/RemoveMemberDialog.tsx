import React, { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, Input } from '@/shared/ui';
import type { TeamMemberViewModel } from '../api/mappers';

interface RemoveMemberDialogProps {
  isOpen: boolean;
  member: TeamMemberViewModel;
  isLastOwner: boolean;
  isSelf: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export const RemoveMemberDialog: React.FC<RemoveMemberDialogProps> = ({
  isOpen,
  member,
  isLastOwner,
  isSelf,
  onClose,
  onConfirm,
}) => {
  const [confirmText, setConfirmText] = useState('');

  if (!isOpen) return null;

  const isBlocked = isLastOwner || isSelf;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center gap-3">
          <div className={`p-3 rounded-xl flex-shrink-0 ${isBlocked ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-600'}`}>
            <AlertTriangle size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              {isBlocked ? 'Acción Bloqueada' : `Eliminar a ${member.name}`}
            </h2>
            <p className="text-xs text-gray-500">Gestión de seguridad del equipo</p>
          </div>
        </div>

        {isBlocked ? (
          <div className="space-y-3">
            <p className="text-sm text-gray-700 bg-amber-50 border border-amber-200 p-3.5 rounded-xl">
              {isSelf
                ? 'No puedes eliminar tu propia cuenta desde el panel de equipo.'
                : 'No es posible eliminar al último propietario de la cuenta para garantizar la continuidad del servicio.'}
            </p>
            <div className="flex justify-end pt-2">
              <Button variant="primary" onClick={onClose} className="text-xs">
                Entendido
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              ¿Estás seguro de que deseas revocar el acceso de <strong className="text-gray-900">{member.email}</strong>? Esta acción suspenderá sus credenciales inmediatamente.
            </p>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-gray-700">
                Escribe <span className="text-red-600 font-mono">ELIMINAR</span> para confirmar:
              </label>
              <Input
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="ELIMINAR"
              />
            </div>

            <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
              <Button variant="outline" onClick={onClose} className="text-xs">
                Cancelar
              </Button>
              <Button
                variant="primary"
                onClick={onConfirm}
                disabled={confirmText !== 'ELIMINAR'}
                className="bg-red-600 hover:bg-red-700 text-white text-xs disabled:opacity-50"
              >
                Sí, Eliminar Miembro
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
