import { useCallback, useState } from 'react';
import { Button, EmptyState, Icon, Skeleton } from '@salepilot/ui';
import { useMutation } from '@/shared/hooks';
import { formatDateTime, t } from '@/shared/i18n';
import { ErrorState, LoadingRegion, ReasonDialog } from '@/shared/ui';
import { rollbackDesign, type DesignVersion } from '../api/designApi';

export interface VersionHistoryProps {
  versions: readonly DesignVersion[] | null;
  error: unknown;
  isLoading: boolean;
  onRetry: () => void;
  /** Con `design:publish`: puede reactivar una versión anterior. */
  canRollback: boolean;
  onRolledBack: (version: DesignVersion) => void;
}

const RollbackDialog = ({ target, onClose, onDone }: { target: DesignVersion | null; onClose: () => void; onDone: (version: DesignVersion) => void }) => {
  // Con el diálogo cerrado (`target` nulo) nadie envía: el identificador vacío nunca llega al servidor.
  const targetId = target?.id ?? '';
  const run = useCallback((reason: string, key: string) => rollbackDesign(targetId, reason, key), [targetId]);
  const mutation = useMutation(run, onDone);
  return (
    <ReasonDialog
      open={target !== null}
      onClose={onClose}
      critical
      title={t('design.history.rollbackTitle')}
      description={t('design.history.rollbackDescription', { note: target?.note ?? '' })}
      confirmLabel={t('design.history.rollbackConfirm')}
      confirmIcon="Undo2"
      mutation={mutation}
    />
  );
};

/** Historial: versiones inmutables, de la más reciente a la más antigua. Reactivar una no la modifica y queda en el Audit Log. */
export const VersionHistory = ({ versions, error, isLoading, onRetry, canRollback, onRolledBack }: VersionHistoryProps) => {
  const [target, setTarget] = useState<DesignVersion | null>(null);
  return (
    <section aria-labelledby="design-history-title" className="flex flex-col gap-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-5">
      <h2 id="design-history-title" className="text-base font-semibold">
        {t('design.history.title')}
      </h2>
      {isLoading ? (
        <LoadingRegion>
          <Skeleton className="h-[8rem] rounded-xl" />
        </LoadingRegion>
      ) : null}
      {error !== null && !isLoading ? <ErrorState error={error} title={t('design.history.loadErrorTitle')} onRetry={onRetry} /> : null}
      {versions && versions.length === 0 ? <EmptyState title={t('design.history.emptyTitle')} description={t('design.history.emptyBody')} icon={<Icon name="History" size="lg" />} /> : null}
      {versions && versions.length > 0 ? (
        <ul className="flex flex-col divide-y divide-[var(--color-border)]">
          {versions.map((version) => (
            <li key={version.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <span className="break-words">{version.note}</span>
                  {version.active ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-success-bg)] px-2 py-0.5 text-xs font-medium text-[var(--color-success-text)]">
                      <Icon name="CircleCheck" size="xs" />
                      {t('design.history.active')}
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-[var(--color-text-muted)]">{formatDateTime(version.publishedAt)}</p>
              </div>
              {canRollback && !version.active ? (
                <Button type="button" variant="outline" size="sm" onClick={() => setTarget(version)}>
                  <Icon name="Undo2" size="sm" />
                  {t('design.history.rollback')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      <RollbackDialog
        target={target}
        onClose={() => setTarget(null)}
        onDone={(version) => {
          setTarget(null);
          onRolledBack(version);
        }}
      />
    </section>
  );
};
