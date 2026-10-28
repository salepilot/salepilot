import React from 'react';
import { Switch } from '@/shared/ui';

interface AgentAvailabilityToggleProps {
  memberId: string;
  currentAvailability: 'available' | 'busy' | 'offline';
  onToggle: (status: 'available' | 'busy' | 'offline') => void;
}

export const AgentAvailabilityToggle: React.FC<AgentAvailabilityToggleProps> = ({
  currentAvailability,
  onToggle,
}) => {
  const isAvailable = currentAvailability === 'available';

  return (
    <div className="flex items-center gap-2">
      <Switch
        checked={isAvailable}
        aria-label="Cambiar disponibilidad de asesor"
        onChange={(e) => onToggle(e.target.checked ? 'available' : 'busy')}
      />
      <span className={`text-xs font-medium ${isAvailable ? 'text-emerald-600' : 'text-[var(--color-text-muted)]'}`}>
        {isAvailable ? 'Disponible' : 'Ocupado'}
      </span>
    </div>
  );
};
