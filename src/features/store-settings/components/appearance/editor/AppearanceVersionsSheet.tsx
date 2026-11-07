import React, { useMemo } from 'react';
import { useTranslation } from '@/shared/i18n';
import { DraftVersionsSheet, type DraftVersionsLabels } from '@/shared/ui/organisms/DraftVersionsSheet';
import { useAppearanceVersions, useRestoreAppearanceVersion } from '../../../api/useStoreSettings';

interface AppearanceVersionsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Versión de concurrencia de «Mi tienda» que exige el servidor al restaurar. */
  settingsVersion: number;
  onRestored: () => void;
}

/** Versiones publicadas de la apariencia; restaurar una la carga como borrador (no publica). */
export const AppearanceVersionsSheet: React.FC<AppearanceVersionsSheetProps> = ({ isOpen, onClose, settingsVersion, onRestored }) => {
  const { t } = useTranslation();
  const versions = useAppearanceVersions(isOpen);
  const restore = useRestoreAppearanceVersion();
  const labels = useMemo<DraftVersionsLabels>(
    () => ({
      title: t('storeSettings.appearanceVersions.title'),
      description: t('storeSettings.appearanceVersions.description'),
      offline: t('storeSettings.appearanceVersions.offline'),
      loading: t('storeSettings.appearanceVersions.loading'),
      errorTitle: t('storeSettings.appearanceVersions.errorTitle'),
      errorMessage: t('storeSettings.appearanceVersions.errorMessage'),
      emptyTitle: t('storeSettings.appearanceVersions.emptyTitle'),
      emptyMessage: t('storeSettings.appearanceVersions.emptyMessage'),
      current: t('storeSettings.appearanceVersions.current'),
      publishedBy: (name) => t('storeSettings.appearanceVersions.publishedBy', { name }),
      restoreFrom: (date) => t('storeSettings.appearanceVersions.restoreFrom', { date }),
      confirmTitle: t('storeSettings.appearanceVersions.confirmTitle'),
      confirmMessage: (date) => t('storeSettings.appearanceVersions.confirmMessage', { date }),
      confirmAction: t('storeSettings.appearanceVersions.confirmAction'),
      cancel: t('storeSettings.appearanceVersions.cancel'),
      restoreError: t('storeSettings.appearanceVersions.restoreError'),
      restoreConflictMessage: t('storeSettings.appearanceVersions.restoreConflictMessage'),
      restoreNotFoundMessage: t('storeSettings.appearanceVersions.restoreNotFoundMessage'),
      restoreErrorMessage: t('storeSettings.appearanceVersions.restoreErrorMessage'),
    }),
    [t],
  );

  return (
    <DraftVersionsSheet
      isOpen={isOpen}
      onClose={onClose}
      labels={labels}
      versions={{ data: versions.data, isLoading: versions.isLoading, error: versions.error, refetch: () => void versions.refetch() }}
      restore={{
        mutateAsync: (versionId) => restore.mutateAsync({ versionId, version: settingsVersion }),
        error: restore.error,
        isPending: restore.isPending,
        reset: restore.reset,
      }}
      onRestored={onRestored}
    />
  );
};
