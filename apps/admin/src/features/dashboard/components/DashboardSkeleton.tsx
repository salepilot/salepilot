import { RESPONSIVE_GRID, Skeleton } from '@salepilot/ui';
import { LoadingRegion } from '@/shared/ui';

const CARDS = 8;
const CHARTS = 3;

/** Primera carga: esqueleto con las dimensiones finales (tarjetas y gráficas), en UN `role="status"`. */
export const DashboardSkeleton = () => (
  <LoadingRegion className="flex flex-col gap-6">
    <div className={RESPONSIVE_GRID.metrics}>
      {Array.from({ length: CARDS }, (_, index) => (
        <Skeleton key={index} className="h-[7.5rem] rounded-2xl" />
      ))}
    </div>
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      {Array.from({ length: CHARTS }, (_, index) => (
        <Skeleton key={index} className="h-[15.5rem] rounded-2xl" />
      ))}
    </div>
  </LoadingRegion>
);
