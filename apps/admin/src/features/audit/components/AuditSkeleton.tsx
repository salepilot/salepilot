import { RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useMediaQuery } from '@/shared/hooks';
import { LoadingRegion } from '@/shared/ui';
import { SKELETON_ROWS, TABLE_MEDIA_QUERY } from '../lib/audit.constants';

/** Primera carga: esqueleto con las dimensiones finales de la vista que se va a montar, en UN `role="status"`. */
export const AuditSkeleton = () => {
  const isTable = useMediaQuery(TABLE_MEDIA_QUERY);
  return (
    <LoadingRegion>
      {isTable ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-card)]">
          <Skeleton className="h-11 rounded-none" />
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <Skeleton key={index} className="mt-px h-[4.25rem] rounded-none opacity-60" />
          ))}
        </div>
      ) : (
        <div className={RESPONSIVE_GRID.entity}>
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <Skeleton key={index} className="h-[12rem] rounded-2xl" />
          ))}
        </div>
      )}
    </LoadingRegion>
  );
};
