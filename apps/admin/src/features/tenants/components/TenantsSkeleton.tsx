import { RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { useMediaQuery } from '@/shared/hooks';
import { LoadingRegion } from '@/shared/ui';
import { SKELETON_ROWS, TABLE_MEDIA_QUERY } from '../lib/tenants.constants';

/** Primera carga del listado: esqueleto con las dimensiones finales de la vista que se va a montar, en UN `role="status"`. */
export const TenantsSkeleton = () => {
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
            <Skeleton key={index} className="h-[11.5rem] rounded-2xl" />
          ))}
        </div>
      )}
    </LoadingRegion>
  );
};

/** Primera carga de la ficha: datos con las dimensiones finales (el encabezado lo resuelve `DetailHeader` con `isLoading`). */
export const TenantDetailSkeleton = () => (
  <LoadingRegion className="flex flex-col gap-4">
    <Skeleton className="h-[19rem] rounded-2xl" />
  </LoadingRegion>
);
