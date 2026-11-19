import React, { useState } from 'react';
import { ApiError } from '@/shared/api';
import { formatDateTime } from '@/shared/i18n';
import { useOnlineStatus } from '@/shared/hooks';
import { Badge } from '../atoms/Badge';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { IconButton } from '../molecules/IconButton';
import { Skeleton } from '../atoms/Skeleton';
import { EmptyState } from '../molecules/EmptyState';
import { ErrorState } from '../molecules/ErrorState';
import { Dialog } from './Dialog';
import { Sheet } from './Sheet';

const SKELETON_ROWS = 3;
const STATUS_CONFLICT = 409;
const STATUS_NOT_FOUND = 404;

export interface DraftVersion {
  id: string;
  publishedAt: string;
  publishedByName: string;
  isCurrent: boolean;
}

/** Textos ya resueltos por quien usa el componente (cada función tiene su vocabulario en el catálogo i18n). */
export interface DraftVersionsLabels {
  title: string;
  description: string;
  offline: string;
  loading: string;
  errorTitle: string;
  errorMessage: string;
  emptyTitle: string;
  emptyMessage: string;
  current: string;
  publishedBy: (name: string) => string;
  restoreFrom: (date: string) => string;
  confirmTitle: string;
  confirmMessage: (date: string) => string;
  confirmAction: string;
  cancel: string;
  restoreError: string;
  restoreConflictMessage: string;
  restoreNotFoundMessage: string;
  restoreErrorMessage: string;
}

export interface DraftVersionsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  labels: DraftVersionsLabels;
  versions: { data: DraftVersion[] | undefined; isLoading: boolean; error: unknown; refetch: () => void };
  restore: { mutateAsync: (versionId: string) => Promise<unknown>; error: unknown; isPending: boolean; reset: () => void };
  onRestored: () => void;
}

/**
 * Patrón P11: versiones publicadas de una función. Restaurar una la carga como borrador y no publica; el servidor
 * decide si la versión sigue disponible (404) o si el borrador cambió (409).
 */
export const DraftVersionsSheet: React.FC<DraftVersionsSheetProps> = ({ isOpen, onClose, labels, versions, restore, onRestored }) => {
  const isOnline = useOnlineStatus();
  const [pending, setPending] = useState<DraftVersion | null>(null);

  const closeConfirm = () => {
    setPending(null);
    restore.reset();
  };

  const confirmRestore = async () => {
    if (!pending) return;
    try {
      await restore.mutateAsync(pending.id);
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
      ? labels.restoreConflictMessage
      : restoreStatus === STATUS_NOT_FOUND
        ? labels.restoreNotFoundMessage
        : labels.restoreErrorMessage;

  const renderBody = () => {
    if (versions.isLoading) {
      return (
        <div role="status" aria-busy="true" className="space-y-3">
          <span className="sr-only">{labels.loading}</span>
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <Skeleton key={index} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      );
    }
    if (versions.error) {
      return <ErrorState title={labels.errorTitle} message={labels.errorMessage} error={versions.error} onRetry={versions.refetch} />;
    }
    const items = versions.data ?? [];
    if (items.length === 0) {
      return <EmptyState title={labels.emptyTitle} description={labels.emptyMessage} icon={<Icon name="History" size={24} />} />;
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
              <p className="truncate text-xs text-[var(--color-text-muted)]">{labels.publishedBy(item.publishedByName)}</p>
            </div>
            {item.isCurrent ? (
              <Badge variant="success">{labels.current}</Badge>
            ) : (
              <IconButton
                variant="ghost"
                aria-label={labels.restoreFrom(formatDateTime(item.publishedAt))}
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
      <Sheet isOpen={isOpen} onClose={onClose} position="right" title={labels.title}>
        <div className="space-y-4">
          <p className="text-sm text-[var(--color-text-muted)]">{labels.description}</p>
          {!isOnline && (
            <p role="status" className="text-sm font-medium text-[var(--color-warning-text)]">
              {labels.offline}
            </p>
          )}
          {renderBody()}
        </div>
      </Sheet>

      <Dialog
        isOpen={pending !== null}
        onClose={closeConfirm}
        title={labels.confirmTitle}
        description={labels.confirmMessage(pending ? formatDateTime(pending.publishedAt) : '')}
        maxWidth="sm"
        dismissible={false}
      >
        {restore.error !== null && restore.error !== undefined && (
          <ErrorState title={labels.restoreError} message={restoreMessage} error={restore.error} />
        )}
        <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end">
          <Button type="button" variant="secondary" onClick={closeConfirm}>
            <Icon name="X" size={16} />
            <span>{labels.cancel}</span>
          </Button>
          <Button type="button" variant="danger" isLoading={restore.isPending} disabled={!isOnline} onClick={() => void confirmRestore()}>
            <Icon name="RotateCcw" size={16} />
            <span>{labels.confirmAction}</span>
          </Button>
        </div>
      </Dialog>
    </>
  );
};
