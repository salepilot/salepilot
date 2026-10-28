import React from 'react';
import { Switch } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { MemberAvailability } from '../api/team.constants';

interface AgentAvailabilityToggleProps {
  memberName: string;
  currentAvailability: MemberAvailability;
  disabled?: boolean;
  onToggle: (status: MemberAvailability) => void;
}

export const AgentAvailabilityToggle: React.FC<AgentAvailabilityToggleProps> = ({
  memberName,
  currentAvailability,
  disabled,
  onToggle,
}) => {
  const { t } = useTranslation();
  const isAvailable = currentAvailability === 'available';

  return (
    <div className="flex items-center gap-2">
      <Switch
        checked={isAvailable}
        {...(disabled ? { disabled } : {})}
        aria-label={t('team.members.availabilityAria', { name: memberName })}
        onChange={(event) => onToggle(event.target.checked ? 'available' : 'busy')}
      />
      <span className={`text-xs font-medium ${isAvailable ? 'text-[var(--color-success-text)]' : 'text-[var(--color-text-muted)]'}`}>
        {isAvailable ? t('team.members.available') : t('team.members.busy')}
      </span>
    </div>
  );
};
