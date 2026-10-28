import { useTranslation } from '@/shared/i18n';
import { Skeleton } from '@/shared/ui';

interface ConversationDetailSkeletonProps {
  showContactPanel: boolean;
}

export const ConversationDetailSkeleton = ({ showContactPanel }: ConversationDetailSkeletonProps) => {
  const { t } = useTranslation();

  return (
    <div className="flex h-full w-full" aria-busy="true" aria-label={t('common.loading')}>
      <div className="flex min-w-0 flex-1 flex-col bg-[var(--color-surface-subtle)]">
        <header className="flex min-h-[72px] shrink-0 items-center justify-between gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-sm sm:p-4">
          <div className="flex min-w-0 items-center gap-3">
            <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-4 w-36 max-w-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
        </header>

        <div className="flex min-h-[68px] shrink-0 items-center gap-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] p-3">
          <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-52 max-w-full" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="hidden h-11 w-36 rounded-xl sm:block" />
        </div>

        <div className="flex flex-1 flex-col justify-end gap-4 overflow-hidden p-4 lg:p-6">
          <Skeleton className="h-14 w-2/3 max-w-md rounded-2xl" />
          <Skeleton className="ml-auto h-16 w-3/5 max-w-md rounded-2xl" />
          <Skeleton className="h-12 w-1/2 max-w-sm rounded-2xl" />
        </div>

        <footer className="shrink-0 space-y-2 border-t border-[var(--color-border)] bg-[var(--color-surface)] p-3 sm:p-4">
          <div className="flex items-end gap-2">
            <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
            <Skeleton className="h-11 flex-1 rounded-2xl" />
            <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
          </div>
          <Skeleton className="h-3 w-40" />
        </footer>
      </div>
      {showContactPanel && (
        <aside className="hidden h-full w-80 shrink-0 space-y-5 border-l border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:block">
          <Skeleton className="mx-auto h-20 w-20 rounded-3xl" />
          <Skeleton className="mx-auto h-5 w-40" />
          <div className="space-y-3 pt-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </aside>
      )}
    </div>
  );
};
