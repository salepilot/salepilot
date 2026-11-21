import React, { useState } from 'react';
import { Button, Dialog, FormAlert, FormField, Input, Icon } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TeamMemberViewModel } from '../api/mappers';

interface RemoveMemberDialogProps {
  isOpen: boolean;
  member: TeamMemberViewModel;
  isLastOwner: boolean;
  isSelf: boolean;
  /** El propietario no se elimina desde el panel, aunque haya más de uno. */
  isOwner?: boolean;
  /** Hay una eliminación en curso: el diálogo no se cierra hasta la respuesta del servidor. */
  isLoading?: boolean;
  /** Error de la última eliminación (ya con el id de solicitud). */
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}

export const RemoveMemberDialog: React.FC<RemoveMemberDialogProps> = ({
  isOpen,
  member,
  isLastOwner,
  isSelf,
  isOwner = false,
  isLoading = false,
  error = null,
  onClose,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const [confirmText, setConfirmText] = useState('');
  const keyword = t('teamDialogs.removeKeyword');

  const isBlocked = isLastOwner || isSelf || isOwner;

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      dismissible={false}
      title={
        <span className="flex items-center gap-3">
          <span
            className={`p-3 rounded-xl shrink-0 ${isBlocked ? 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]' : 'bg-[var(--color-danger-bg)] text-[var(--color-danger)]'}`}
          >
            <Icon name="TriangleAlert" size={24} />
          </span>
          <span>{isBlocked ? t('teamDialogs.removeBlockedTitle') : t('teamDialogs.removeTitle', { name: member.name })}</span>
        </span>
      }
      description={t('teamDialogs.removeSubtitle')}
    >
      {isBlocked ? (
        <div className="space-y-3">
          <p className="text-sm text-[var(--color-text)] bg-[var(--color-warning-bg)] border border-[var(--color-warning)]/30 p-3.5 rounded-xl">
            {isSelf
              ? t('teamDialogs.removeSelfBlocked')
              : isLastOwner
                ? t('teamDialogs.removeLastOwnerBlocked')
                : t('teamDialogs.removeOwnerBlocked')}
          </p>
          <div className="flex justify-end pt-2">
            <Button variant="primary" onClick={onClose}>
              <Icon name="Check" size={14} />
              <span>{t('teamDialogs.understood')}</span>
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-text-muted)]">
            {t('teamDialogs.removeQuestion', { email: member.email })}
          </p>

          {error && <FormAlert message={error} />}

          <FormField label={t('teamDialogs.removeTypePrompt', { keyword })}>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={keyword}
              autoComplete="off"
              disabled={isLoading}
            />
          </FormField>

          <div className="flex flex-col gap-2 pt-4 border-t border-[var(--color-border)] sm:flex-row sm:items-center sm:justify-end">
            <Button variant="outline" onClick={onClose} disabled={isLoading}>
              <Icon name="X" size={14} />
              <span>{t('teamDialogs.cancel')}</span>
            </Button>
            <Button variant="danger" onClick={onConfirm} isLoading={isLoading} disabled={confirmText !== keyword || isLoading}>
              <Icon name="Trash" size={14} />
              <span>{t('teamDialogs.removeConfirm')}</span>
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
};
