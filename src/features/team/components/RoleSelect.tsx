import React from 'react';
import { Select } from '@/shared/ui';

interface RoleSelectProps {
  currentRole: 'owner' | 'admin' | 'agent' | 'viewer';
  isSelf: boolean;
  isLastOwner: boolean;
  onChangeRole: (newRole: 'owner' | 'admin' | 'agent' | 'viewer') => void;
}

export const RoleSelect: React.FC<RoleSelectProps> = ({
  currentRole,
  isSelf,
  isLastOwner,
  onChangeRole,
}) => {
  const isDisabled = isSelf || isLastOwner;

  let tooltipMessage = '';
  if (isSelf) {
    tooltipMessage = 'No puedes cambiar tu propio rol.';
  } else if (isLastOwner) {
    tooltipMessage = 'No se puede cambiar el rol del último propietario.';
  }

  return (
    <div className="relative group">
      <Select
        value={currentRole}
        disabled={isDisabled}
        onChange={(e) => onChangeRole(e.target.value as 'owner' | 'admin' | 'agent' | 'viewer')}
        className="text-xs py-1 px-2 h-8 font-medium"
      >
        <option value="owner">Propietario</option>
        <option value="admin">Administrador</option>
        <option value="agent">Agente</option>
        <option value="viewer">Solo Lectura</option>
      </Select>

      {isDisabled && (
        <div className="absolute bottom-full left-0 mb-1 hidden group-hover:block bg-[var(--color-text)] text-white text-[10px] rounded px-2 py-1 whitespace-nowrap shadow-lg z-10">
          {tooltipMessage}
        </div>
      )}
    </div>
  );
};
