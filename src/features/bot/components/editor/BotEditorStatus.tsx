import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { Badge } from '@/shared/ui';
import { BOT_EDITOR_STATUS_ID } from './BotEditorToolbar';

interface BotEditorStatusProps {
  isDirty: boolean;
  hasUnpublished: boolean;
  isSaving: boolean;
  publishedNotice: boolean;
  restoredNotice: boolean;
}

/** Estado del borrador (insignia y texto en vivo): sin guardar, pendiente de publicar o publicado. */
export const BotEditorStatus: React.FC<BotEditorStatusProps> = ({ isDirty, hasUnpublished, isSaving, publishedNotice, restoredNotice }) => {
  const { t } = useTranslation();
  const isPublishedStatus = !isDirty && !hasUnpublished;
  const statusBadge = isDirty
    ? t('botEditor.statusBadgeDirty')
    : hasUnpublished
      ? t('botEditor.statusBadgePending')
      : t('botEditor.statusBadgePublished');
  const justPublished = publishedNotice && !isDirty && !hasUnpublished;
  const statusCopy = isSaving
    ? t('botEditor.statusSaving')
    : justPublished
      ? t('botEditor.publishedNotice')
      : restoredNotice && !isDirty
        ? t('botEditor.restoredNotice')
        : isDirty
          ? t('botEditor.statusDirty')
          : hasUnpublished
            ? t('botEditor.statusPending')
            : t('botEditor.statusPublished');
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Badge variant={isPublishedStatus ? 'success' : 'warning'}>{statusBadge}</Badge>
      <p id={BOT_EDITOR_STATUS_ID} role="status" className="sr-only text-xs text-[var(--color-text-muted)] sm:not-sr-only">
        {statusCopy}
      </p>
    </div>
  );
};
