import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { Button, Dialog } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { TeamMemberViewModel } from '../api/mappers';

type DialogRole = 'owner' | 'admin' | 'agent' | 'viewer';

interface ChangeRoleDialogProps {
  isOpen: boolean;
  member: TeamMemberViewModel;
  newRole: DialogRole;
  onClose: () => void;
  onConfirm: () => void;
}

const ROLE_LABEL_KEYS: Record<DialogRole, TranslationKey> = {
  owner: 'teamDialogs.roleOwner',
  admin: 'teamDialogs.roleAdmin',
  agent: 'teamDialogs.roleAgent',
  viewer: 'teamDialogs.roleViewer',
};

const isDialogRole = (value: string): value is DialogRole => value in ROLE_LABEL_KEYS;

export const ChangeRoleDialog: React.FC<ChangeRoleDialogProps> = ({
  isOpen,
  member,
  newRole,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const roleLabel = (role: string): string => (isDialogRole(role) ? t(ROLE_LABEL_KEYS[role]) : role);

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={
        <span className="flex items-center gap-3">
          <span className="p-3 bg-indigo-50 text-indigo-600 rounded-xl shrink-0">
            <ShieldCheck size={24} aria-hidden="true" />
          </span>
          <span>{t('teamDialogs.changeRoleTitle')}</span>
        </span>
      }
      description={t('teamDialogs.changeRoleSubtitle')}
    >
      <div className="space-y-3">
        <p className="text-sm text-[var(--color-text)]">
          {t('teamDialogs.changeRoleQuestion', { name: member.name, email: member.email })}
        </p>

        <div className="p-3 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-center justify-between gap-2 text-xs">
          <span className="text-[var(--color-text-muted)]">
            {t('teamDialogs.currentRole', { role: roleLabel(member.role) })}
          </span>
          <span className="font-bold text-[var(--color-primary)]" aria-hidden="true">
            →
          </span>
          <span className="font-bold text-[var(--color-primary)]">
            {t('teamDialogs.newRole', { role: roleLabel(newRole) })}
          </span>
        </div>

        <p className="text-xs text-[var(--color-text-muted)]">{t('teamDialogs.changeRoleNote')}</p>
      </div>

      <div className="flex items-center justify-end gap-3 pt-4 mt-4 border-t border-[var(--color-border)]">
        <Button variant="outline" onClick={onClose} className="text-xs">
          {t('teamDialogs.cancel')}
        </Button>
        <Button variant="primary" onClick={onConfirm} className="text-xs">
          {t('teamDialogs.changeRoleTitle')}
        </Button>
      </div>
    </Dialog>
  );
};
