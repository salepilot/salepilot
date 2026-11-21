import React from 'react';
import { Button, Dialog, FormAlert, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import type { TeamMemberViewModel } from '../api/mappers';

type DialogRole = 'owner' | 'admin' | 'agent' | 'viewer';

interface ChangeRoleDialogProps {
  isOpen: boolean;
  member: TeamMemberViewModel;
  newRole: DialogRole;
  /** Hay un cambio en curso: el diálogo no se cierra hasta la respuesta del servidor. */
  isLoading?: boolean;
  /** Error del último intento (ya con el id de solicitud). */
  error?: string | null;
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
  isLoading = false,
  error = null,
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
      dismissible={!isLoading}
      title={
        <span className="flex items-center gap-3">
          <span className="p-3 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-xl shrink-0">
            <Icon name="ShieldCheck" size={24} />
          </span>
          <span>{t('teamDialogs.changeRoleTitle')}</span>
        </span>
      }
      description={t('teamDialogs.changeRoleSubtitle')}
    >
      <div className="space-y-3">
        {error && <FormAlert message={error} />}
        <p className="text-sm text-[var(--color-text)]">
          {t('teamDialogs.changeRoleQuestion', { name: member.name, email: member.email })}
        </p>

        <div className="p-3 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] flex items-center justify-between gap-2 text-xs">
          <span className="text-[var(--color-text-muted)]">
            {t('teamDialogs.currentRole', { role: roleLabel(member.role) })}
          </span>
          <Icon name="ArrowRight" size={14} className="text-[var(--color-primary)]" />
          <span className="font-bold text-[var(--color-primary)]">
            {t('teamDialogs.newRole', { role: roleLabel(newRole) })}
          </span>
        </div>

        <p className="text-xs text-[var(--color-text-muted)]">{t('teamDialogs.changeRoleNote')}</p>
      </div>

      <div className="flex flex-col gap-2 pt-4 mt-4 border-t border-[var(--color-border)] sm:flex-row sm:items-center sm:justify-end">
        <Button variant="outline" onClick={onClose} disabled={isLoading}>
          <Icon name="X" size={14} />
          <span>{t('teamDialogs.cancel')}</span>
        </Button>
        <Button variant="primary" onClick={onConfirm} isLoading={isLoading}>
          <Icon name="ShieldCheck" size={14} />
          <span>{t('teamDialogs.changeRoleTitle')}</span>
        </Button>
      </div>
    </Dialog>
  );
};
