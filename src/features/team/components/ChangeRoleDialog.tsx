import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/shared/ui';
import type { TeamMemberViewModel } from '../api/mappers';

interface ChangeRoleDialogProps {
  isOpen: boolean;
  member: TeamMemberViewModel;
  newRole: 'owner' | 'admin' | 'agent' | 'viewer';
  onClose: () => void;
  onConfirm: () => void;
}

const roleNames: Record<string, string> = {
  owner: 'Propietario',
  admin: 'Administrador',
  agent: 'Agente / Ventas',
  viewer: 'Solo Lectura',
};

export const ChangeRoleDialog: React.FC<ChangeRoleDialogProps> = ({
  isOpen,
  member,
  newRole,
  onClose,
  onConfirm,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl flex-shrink-0">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">Confirmar Cambio de Rol</h2>
            <p className="text-xs text-gray-500">Gestión de permisos del colaborador</p>
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-sm text-gray-700">
            ¿Estás seguro de que deseas cambiar el rol de <strong className="text-gray-900">{member.name}</strong> ({member.email})?
          </p>

          <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 flex items-center justify-between text-xs">
            <span className="text-gray-500">
              Rol actual: <strong className="text-gray-800">{roleNames[member.role] || member.role}</strong>
            </span>
            <span className="text-indigo-600 font-bold">→</span>
            <span className="text-indigo-700 font-bold">
              Nuevo rol: {roleNames[newRole] || newRole}
            </span>
          </div>

          <p className="text-xs text-gray-500">
            Los permisos asociados al nuevo rol se aplicarán de inmediato.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
          <Button variant="outline" onClick={onClose} className="text-xs">
            Cancelar
          </Button>
          <Button
            variant="primary"
            onClick={onConfirm}
            className="text-xs"
          >
            Confirmar Cambio de Rol
          </Button>
        </div>
      </div>
    </div>
  );
};
