import React from 'react';
import { Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { MemberAvailability } from '../api/team.constants';

interface AgentAvailabilityToggleProps {
  memberName: string;
  currentAvailability: MemberAvailability;
  disabled?: boolean;
  /** Hay un guardado en curso para esta persona. */
  isUpdating?: boolean;
  onToggle: (status: MemberAvailability) => void;
}

export const AgentAvailabilityToggle: React.FC<AgentAvailabilityToggleProps> = ({
  memberName,
  currentAvailability,
  disabled,
  isUpdating = false,
  onToggle,
}) => {
  const { t } = useTranslation();
  const isAvailable = currentAvailability === 'available';
  const isBlocked = disabled || isUpdating;

  return (
    <div className="flex items-center gap-2" aria-busy={isUpdating}>
      <Switch
        checked={isAvailable}
        {...(isBlocked ? { disabled: true } : {})}
        aria-label={t('team.members.availabilityAria', { name: memberName })}
        onChange={(event) => onToggle(event.target.checked ? 'available' : 'busy')}
      />
      <span
        className={`text-xs font-medium ${isUpdating ? 'text-[var(--color-text-muted)]' : isAvailable ? 'text-[var(--color-success-text)]' : 'text-[var(--color-text-muted)]'}`}
      >
        {isUpdating
          ? t('team.members.savingAvailability')
          : isAvailable
            ? t('team.members.available')
            : t('team.members.busy')}
      </span>
    </div>
  );
};
