import { RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { LoadingRegion } from '@/shared/ui';

/** Primera carga del listado: tres tarjetas con el alto final (`plans`: 1, 2 y 3 columnas), en UN `role="status"`. */
export const PlansSkeleton = () => (
  <LoadingRegion>
    <div className={RESPONSIVE_GRID.plans}>
      {Array.from({ length: 3 }, (_, index) => (
        <Skeleton key={index} className="h-[22rem] rounded-2xl" />
      ))}
    </div>
  </LoadingRegion>
);

/** Primera carga del editor: bloques con las dimensiones finales de precio, límites y funciones. */
export const PlanEditorSkeleton = () => (
  <LoadingRegion className="flex flex-col gap-4">
    <Skeleton className="h-40 rounded-2xl" />
    <Skeleton className="h-96 rounded-2xl" />
    <Skeleton className="h-72 rounded-2xl" />
  </LoadingRegion>
);
