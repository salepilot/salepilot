import { Skeleton } from '@salepilot/ui';
import { LoadingRegion } from '@/shared/ui';

/** Esqueleto de ruta con las dimensiones finales de una pantalla de índice (título, línea de apoyo y bloque de contenido). */
export const RouteSkeleton = () => (
  <LoadingRegion className="flex flex-col gap-6">
    <div className="flex flex-col gap-2">
      <Skeleton className="h-8 w-48 max-w-full" />
      <Skeleton className="h-4 w-72 max-w-full" />
    </div>
    <Skeleton className="h-56 w-full rounded-2xl" />
  </LoadingRegion>
);

/** Esqueleto de arranque (restauración de sesión y carga de la primera ruta): ocupa la pantalla, sin saltos al entrar al shell. */
export const BootSkeleton = () => (
  <div className="flex h-dvh flex-col bg-[var(--color-surface-subtle)]">
    <Skeleton className="h-6 w-full" />
    <LoadingRegion className="flex min-h-0 flex-1">
      <Skeleton className="hidden h-full w-64 shrink-0 lg:block" />
      <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 sm:p-6 lg:p-8">
        <Skeleton className="h-8 w-48 max-w-full" />
        <Skeleton className="h-4 w-72 max-w-full" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
    </LoadingRegion>
  </div>
);
