import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { ErrorState } from '@/shared/ui';

interface BotEditorErrorNoticeProps {
  saveError: Error | null;
  publishError: Error | null;
  isConflict: boolean;
  onReload: () => void;
}

/** Error del último guardado o publicación; el conflicto de versión ofrece recargar. */
export const BotEditorErrorNotice: React.FC<BotEditorErrorNoticeProps> = ({ saveError, publishError, isConflict, onReload }) => {
  const { t } = useTranslation();
  const actionError = saveError ?? publishError;
  if (!actionError) return null;
  return (
    <ErrorState
      title={
        saveError
          ? isConflict
            ? t('botEditor.conflictTitle')
            : t('botEditor.saveError')
          : t('botEditor.publishError')
      }
      message={
        saveError
          ? isConflict
            ? t('botEditor.conflictMessage')
            : t('botEditor.saveErrorMessage')
          : t('botEditor.publishErrorMessage')
      }
      error={actionError}
      {...(isConflict ? { onRetry: onReload } : {})}
    />
  );
};
