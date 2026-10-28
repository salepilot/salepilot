import React from 'react';
import { Select } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { INVITABLE_ROLES, OWNER_ROLE, ROLE_LABEL, type InvitableRole, type MemberRole } from '../api/team.constants';

interface RoleSelectProps {
  memberName: string;
  currentRole: MemberRole;
  isSelf: boolean;
  isLastOwner: boolean;
  onChangeRole: (newRole: InvitableRole) => void;
}

const isInvitableRole = (value: string): value is InvitableRole => INVITABLE_ROLES.some((role) => role === value);

export const RoleSelect: React.FC<RoleSelectProps> = ({ memberName, currentRole, isSelf, isLastOwner, onChangeRole }) => {
  const { t } = useTranslation();
  const isOwner = currentRole === OWNER_ROLE;
  const isDisabled = isSelf || isLastOwner || isOwner;
  const reason = isSelf
    ? t('team.members.roleSelf')
    : isLastOwner || isOwner
      ? t('team.members.roleLastOwner')
      : undefined;

  return (
    <div>
      <Select
        value={currentRole}
        disabled={isDisabled}
        aria-label={t('team.members.roleAria', { name: memberName })}
        {...(reason ? { title: reason } : {})}
        onChange={(event) => {
          if (isInvitableRole(event.target.value)) onChangeRole(event.target.value);
        }}
        className="text-xs py-1 px-2 h-11 font-medium"
      >
        {isOwner && <option value={OWNER_ROLE}>{t(ROLE_LABEL.owner)}</option>}
        {INVITABLE_ROLES.map((role) => (
          <option key={role} value={role}>
            {t(ROLE_LABEL[role])}
          </option>
        ))}
      </Select>
      {reason && <span className="sr-only">{reason}</span>}
    </div>
  );
};
