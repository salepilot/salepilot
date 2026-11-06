import React, { useState } from 'react';
import { ApiError } from '@/shared/api';
import { formatDateTime, useTranslation } from '@/shared/i18n';
import { useOnlineStatus } from '@/shared/hooks';
import { Badge, Button, Dialog, EmptyState, ErrorState, Icon, IconButton, Sheet, Skeleton } from '@/shared/ui';
import {
  useAppearanceVersions,
  useRestoreAppearanceVersion,
  type StoreAppearanceVersion,
} from '../../../api/useStoreSettings';

const SKELETON_ROWS = 3;
const STATUS_CONFLICT = 409;
const STATUS_NOT_FOUND = 404;

interface AppearanceVersionsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Versión de concurrencia de «Mi tienda» que exige el servidor al restaurar. */
  settingsVersion: number;
  onRestored: () => void;
}

/** Lista de versiones publicadas de la apariencia; restaurar una la carga como borrador (no publica). */
export const AppearanceVersionsSheet: React.FC<AppearanceVersionsSheetProps> = ({ isOpen, onClose, settingsVersion, onRestored }) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();
  const versions = useAppearanceVersions(isOpen);
  const restore = useRestoreAppearanceVersion();
  const [pending, setPending] = useState<StoreAppearanceVersion | null>(null);

  const closeConfirm = () => {
    setPending(null);
    restore.reset();
  };

  const confirmRestore = async () => {
    if (!pending) return;
    try {
      await restore.mutateAsync({ versionId: pending.id, version: settingsVersion });
      setPending(null);
      onClose();
      onRestored();
    } catch {
      // El error queda en restore.error y se muestra dentro del diálogo.
    }
  };

  const restoreStatus = restore.error instanceof ApiError ? restore.error.status : undefined;
  const restoreMessage =
    restoreStatus === STATUS_CONFLICT
      ? t('storeSettings.appearanceVersions.restoreConflictMessage')
      : restoreStatus === STATUS_NOT_FOUND
        ? t('storeSettings.appearanceVersions.restoreNotFoundMessage')
        : t('storeSettings.appearanceVersions.restoreErrorMessage');

  const renderBody = () => {
    if (versions.isLoading) {
      return (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{t('storeSettings.appearanceVersions.loading')}</span>
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      );
    }
    if (versions.error) {
      return (
        <ErrorState
          title={t('storeSettings.appearanceVersions.errorTitle')}
          message={t('storeSettings.appearanceVersions.errorMessage')}
          error={versions.error}
          onRetry={() => void versions.refetch()}
        />
      );
    }
    const items = versions.data ?? [];
    if (items.length === 0) {
      return (
        <EmptyState
          title={t('storeSettings.appearanceVersions.emptyTitle')}
          description={t('storeSettings.appearanceVersions.emptyMessage')}
          icon={<Icon name="History" size={24} />}
        />
      );
    }
    return (
      <ul className="space-y-2">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--color-text)]">{formatDateTime(item.publishedAt)}</p>
              <p className="truncate text-xs text-[var(--color-text-muted)]">
                {t('storeSettings.appearanceVersions.publishedBy', { name: item.publishedByName })}
              </p>
            </div>
            {item.isCurrent ? (
              <Badge variant="success">{t('storeSettings.appearanceVersions.current')}</Badge>
            ) : (
              <IconButton
                variant="ghost"
                aria-label={t('storeSettings.appearanceVersions.restoreFrom', { date: formatDateTime(item.publishedAt) })}
                disabled={!isOnline}
                onClick={() => setPending(item)}
                icon={<Icon name="RotateCcw" size={18} />}
              />
            )}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <>
      <Sheet isOpen={isOpen} onClose={onClose} position="right" title={t('storeSettings.appearanceVersions.title')}>
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-text-muted)]">{t('storeSettings.appearanceVersions.description')}</p>
          {!isOnline && (
            <p role="status" className="text-sm font-medium text-[var(--color-warning-text)]">
              {t('storeSettings.appearanceVersions.offline')}
            </p>
          )}
          {renderBody()}
        </div>
      </Sheet>

      <Dialog
        isOpen={pending !== null}
        onClose={closeConfirm}
        title={t('storeSettings.appearanceVersions.confirmTitle')}
        description={t('storeSettings.appearanceVersions.confirmMessage', { date: pending ? formatDateTime(pending.publishedAt) : '' })}
        maxWidth="sm"
        dismissible={false}
      >
        {restore.error && (
          <ErrorState title={t('storeSettings.appearanceVersions.restoreError')} message={restoreMessage} error={restore.error} />
        )}
        <div className="flex gap-2 pt-2">
          <Button type="button" variant="danger" className="flex-1" isLoading={restore.isPending} disabled={!isOnline} onClick={() => void confirmRestore()}>
            <Icon name="RotateCcw" size={16} />
            <span>{t('storeSettings.appearanceVersions.confirmAction')}</span>
          </Button>
          <Button type="button" variant="secondary" className="flex-1" onClick={closeConfirm}>
            <Icon name="X" size={16} />
            <span>{t('storeSettings.appearanceVersions.cancel')}</span>
          </Button>
        </div>
      </Dialog>
    </>
  );
};
