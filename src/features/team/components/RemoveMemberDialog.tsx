import React, { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, Dialog, FormField, Input } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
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
  const { t } = useTranslation();
  const [confirmText, setConfirmText] = useState('');
  const keyword = t('teamDialogs.removeKeyword');

  // Cada vez que se abre, la confirmación parte vacía.
  useEffect(() => {
    if (isOpen) setConfirmText('');
  }, [isOpen]);

  const isBlocked = isLastOwner || isSelf;

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="md"
      title={
        <span className="flex items-center gap-3">
          <span
            className={`p-3 rounded-xl shrink-0 ${isBlocked ? 'bg-amber-100 text-[var(--color-warning-text)]' : 'bg-[var(--color-danger-bg)] text-[var(--color-danger)]'}`}
          >
            <AlertTriangle size={24} aria-hidden="true" />
          </span>
          <span>{isBlocked ? t('teamDialogs.removeBlockedTitle') : t('teamDialogs.removeTitle', { name: member.name })}</span>
        </span>
      }
      description={t('teamDialogs.removeSubtitle')}
    >
      {isBlocked ? (
        <div className="space-y-3">
          <p className="text-sm text-[var(--color-text)] bg-[var(--color-warning-bg)] border border-amber-200 p-3.5 rounded-xl">
            {isSelf ? t('teamDialogs.removeSelfBlocked') : t('teamDialogs.removeLastOwnerBlocked')}
          </p>
          <div className="flex justify-end pt-2">
            <Button variant="primary" onClick={onClose} className="text-xs">
              {t('teamDialogs.understood')}
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-text-muted)]">
            {t('teamDialogs.removeQuestion', { email: member.email })}
          </p>

          <FormField label={t('teamDialogs.removeTypePrompt', { keyword })}>
            <Input
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder={keyword}
              autoComplete="off"
            />
          </FormField>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--color-border)]">
            <Button variant="outline" onClick={onClose} className="text-xs">
              {t('teamDialogs.cancel')}
            </Button>
            <Button variant="danger" onClick={onConfirm} disabled={confirmText !== keyword} className="text-xs">
              {t('teamDialogs.removeConfirm')}
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  );
};
