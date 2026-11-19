import { useTranslation } from '@/shared/i18n';
import { Skeleton } from '@/shared/ui';
import { APP_CONTAINER_CLASSES, PAGE_WIDTH_CLASSES, RESPONSIVE_GRID } from '@/shared/ui/responsive.constants';

/**
 * `embedded`: dentro de un layout que ya aporta el contenedor y el relleno (`AppLayout`), el esqueleto
 * no los repite, para que no cambie de posición al llegar el contenido.
 */
export const InternalPageSkeleton = ({ embedded = false }: { embedded?: boolean } = {}) => {
  const { t } = useTranslation();

  return (
    <div className={`${embedded ? '' : `${APP_CONTAINER_CLASSES} py-4 sm:py-6 lg:py-8`} space-y-6`} role="status" aria-busy="true" aria-label={t('common.loading')}>
      <div className="flex items-center justify-between gap-4">
        <Skeleton className="h-8 w-48 rounded-xl" />
        <Skeleton className="h-8 w-24 rounded-xl" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  );
};

const AuthCardSkeleton = () => (
  <div className="w-full max-w-md space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-sm sm:p-5">
    <div className="space-y-2 text-center">
      <Skeleton className="mx-auto h-5 w-20 rounded-full" />
      <Skeleton className="mx-auto h-7 w-2/3 rounded-lg" />
      <Skeleton className="mx-auto h-3.5 w-40 rounded" />
    </div>

    <div className="space-y-3">
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2.5">
        <Skeleton className="h-9 w-full rounded-xl" />
      </div>

      <div className="flex items-center gap-2 px-1">
        <div className="h-px flex-1 bg-[var(--color-border)]" />
        <Skeleton className="h-3 w-12 rounded" />
        <div className="h-px flex-1 bg-[var(--color-border)]" />
      </div>

      <div className="space-y-2">
        <Skeleton className="h-3.5 w-16 rounded" />
        <Skeleton className="h-10 w-full rounded-xl" />
      </div>

      <Skeleton className="h-10 w-full rounded-xl" />

      <div className="flex justify-center">
        <Skeleton className="h-3.5 w-28 rounded" />
      </div>

      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-2.5">
        <div className="flex items-center justify-between gap-3">
          <Skeleton className="h-3.5 w-16 rounded" />
          <Skeleton className="h-7 w-14 rounded-lg" />
        </div>
      </div>

      <div className="pt-1 text-center">
        <Skeleton className="mx-auto h-3.5 w-36 rounded" />
      </div>
    </div>
  </div>
);

/**
 * Esqueleto de una pantalla de acceso. Dentro de `AuthLayout` (ruta con carga diferida) se pinta solo
 * la tarjeta, porque el layout ya aporta logo, fondo y centrado. Como `standalone` (mientras se
 * restaura la sesión antes de montar el router) replica también esa cabecera para que no salte el logo.
 */
export const AuthPageSkeleton = ({ standalone = false }: { standalone?: boolean } = {}) => {
  const { t } = useTranslation();

  if (!standalone) {
    return (
      <div className="w-full" role="status" aria-busy="true" aria-label={t('common.loading')}>
        <AuthCardSkeleton />
      </div>
    );
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--color-surface-subtle)] safe-padding-bottom" role="status" aria-busy="true" aria-label={t('common.loading')}>
      <header className="flex justify-center px-4 py-8">
        <Skeleton className="h-12 w-[200px] rounded-lg" />
      </header>
      <main className="flex w-full flex-1 justify-center overflow-y-auto px-4 pb-8">
        <div className="my-auto w-full max-w-md">
          <AuthCardSkeleton />
        </div>
      </main>
    </div>
  );
};

/** Encabezado de sección del esqueleto: mismo antetítulo, título y descripción que `LandingSectionIntro`. */
const LandingSectionIntroSkeleton = ({ pill = false }: { pill?: boolean }) => (
  <div className="mx-auto mb-10 max-w-3xl text-center sm:mb-12">
    <Skeleton className={pill ? 'mx-auto h-6 w-32 rounded-full' : 'mx-auto h-4 w-32'} />
    <Skeleton className="mx-auto mt-3 h-9 w-full max-w-lg" />
    <Skeleton className="mx-auto mt-4 h-5 w-full max-w-2xl" />
  </div>
);

export const MarketingLandingSkeleton = () => {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-[var(--color-surface)] text-[var(--color-text)]" role="status" aria-busy="true" aria-label={t('common.loading')}>
      {/* Anuncio y encabezado con las mismas zonas que la landing */}
      <Skeleton className="h-9 w-full rounded-none" />
      <header className="border-b border-[var(--color-border)]">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Skeleton className="h-10 w-[152px] rounded-lg" />
          <div className="hidden items-center gap-6 lg:flex">
            {[0, 1, 2, 3, 4].map((item) => (
              <Skeleton key={item} className="h-4 w-20" />
            ))}
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Skeleton className="hidden h-11 w-20 sm:block" />
            <Skeleton className="hidden h-11 w-32 min-[420px]:block" />
            <Skeleton className="h-11 w-11 rounded-xl lg:hidden" />
          </div>
        </div>
      </header>

      <main className="overflow-hidden">
        {/* Héroe: texto a la izquierda y simulación a la derecha */}
        <section>
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-12 sm:px-6 sm:py-20 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12 lg:px-8 lg:py-24">
            <div className="space-y-5">
              <Skeleton className="h-7 w-40 rounded-full" />
              <div className="space-y-3">
                <Skeleton className="h-10 w-full max-w-xl sm:h-12" />
                <Skeleton className="h-10 w-11/12 max-w-lg sm:h-12" />
                <Skeleton className="h-10 w-3/4 max-w-md sm:h-12" />
              </div>
              <div className="space-y-2 pt-2">
                <Skeleton className="h-5 w-full max-w-xl" />
                <Skeleton className="h-5 w-10/12 max-w-lg" />
              </div>
              <div className="flex flex-col gap-3 pt-3 sm:flex-row">
                <Skeleton className="h-12 w-full rounded-xl sm:w-44" />
                <Skeleton className="h-12 w-full rounded-xl sm:w-40" />
              </div>
              <div className="flex flex-wrap gap-4 pt-5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-36" />
              </div>
            </div>

            <div className="min-h-80 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl sm:min-h-96 sm:rounded-3xl">
              <div className="flex h-12 items-center gap-2 border-b border-[var(--color-border)] px-4">
                <Skeleton className="h-2.5 w-2.5 rounded-full" />
                <Skeleton className="h-2.5 w-2.5 rounded-full" />
                <Skeleton className="h-2.5 w-2.5 rounded-full" />
                <Skeleton className="ml-3 h-3 w-16" />
              </div>
              <div className="grid min-h-72 sm:min-h-84 sm:grid-cols-[9rem_1fr]">
                <div className="hidden border-r border-[var(--color-border)] p-4 sm:block">
                  <Skeleton className="mb-7 h-6 w-24" />
                  <div className="space-y-3">
                    <Skeleton className="h-8 w-full rounded-lg" />
                    <Skeleton className="h-8 w-full rounded-lg" />
                    <Skeleton className="h-8 w-full rounded-lg" />
                    <Skeleton className="h-8 w-full rounded-lg" />
                  </div>
                </div>
                <div className="space-y-5 bg-[var(--color-surface-subtle)] p-4 sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-6 w-24 rounded-full" />
                  </div>
                  <div className="space-y-4 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-3 w-1/2" />
                      </div>
                    </div>
                    <Skeleton className="h-16 w-full rounded-xl" />
                    <div className="flex gap-2">
                      <Skeleton className="h-7 w-20 rounded-full" />
                      <Skeleton className="h-7 w-24 rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Métricas: cuatro tarjetas en la receta `form` (1→2), como la sección real */}
        <section className="bg-[var(--color-surface-subtle)] py-14 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <LandingSectionIntroSkeleton />
            <div className={RESPONSIVE_GRID.form}>
              {[0, 1, 2, 3].map((item) => (
                <Skeleton key={item} className="h-48 rounded-2xl" />
              ))}
            </div>
            <Skeleton className="mx-auto mt-8 h-4 w-64" />
          </div>
        </section>

        {/* Plataforma: mosaico de cuatro tarjetas, dos anchas */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <LandingSectionIntroSkeleton />
            <div className={RESPONSIVE_GRID.plans}>
              {[0, 1, 2, 3].map((item) => (
                <Skeleton key={item} className={`h-[26rem] rounded-3xl ${item === 0 || item === 3 ? 'md:col-span-2' : ''}`} />
              ))}
            </div>
          </div>
        </section>

        {/* Cómo funciona: tres pasos */}
        <section className="bg-[var(--color-surface-subtle)] py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <LandingSectionIntroSkeleton />
            <div className={RESPONSIVE_GRID.plans}>
              {[0, 1, 2].map((item) => (
                <Skeleton key={item} className={`h-56 rounded-3xl ${item === 2 ? 'sm:col-span-2 lg:col-span-1' : ''}`} />
              ))}
            </div>
          </div>
        </section>

        {/* Calculadora: controles a la izquierda y resultado a la derecha desde `lg` */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <LandingSectionIntroSkeleton pill />
            <div className="mx-auto max-w-5xl rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface-card)] p-6 shadow-lg sm:p-10">
              <div className={RESPONSIVE_GRID.split}>
                <div className="space-y-6 lg:col-span-2">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <Skeleton className="h-4 w-40" />
                        <Skeleton className="h-9 w-24 rounded-xl" />
                      </div>
                      <Skeleton className="h-3 w-full rounded-lg" />
                    </div>
                  ))}
                  <div className="space-y-2">
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-11 w-full rounded-xl" />
                    <Skeleton className="h-3 w-64" />
                  </div>
                </div>
                <div className="space-y-3">
                  <Skeleton className="h-5 w-32" />
                  <Skeleton className="h-28 rounded-2xl" />
                  <Skeleton className="h-28 rounded-2xl" />
                  <Skeleton className="h-28 rounded-2xl" />
                  <Skeleton className="h-12 w-full rounded-xl" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Preguntas frecuentes: cinco filas plegables */}
        <section className="bg-[var(--color-surface-subtle)] py-16 sm:py-24">
          <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
            <LandingSectionIntroSkeleton pill />
            <div className="space-y-3.5">
              {[0, 1, 2, 3, 4].map((item) => (
                <Skeleton key={item} className="h-16 rounded-2xl" />
              ))}
            </div>
          </div>
        </section>

        {/* Cierre con el llamado a la acción */}
        <section className="px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="mx-auto flex max-w-7xl flex-col items-start gap-8 rounded-3xl bg-[var(--color-surface-subtle)] p-8 sm:p-12 md:flex-row md:items-center md:justify-between lg:p-16">
            <div className="w-full max-w-2xl space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-10 w-full max-w-md sm:h-12" />
              <Skeleton className="h-5 w-10/12 max-w-lg" />
            </div>
            <Skeleton className="h-12 w-full rounded-xl md:w-48" />
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--color-border)]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div className="space-y-2">
              <Skeleton className="h-8 w-[136px]" />
              <Skeleton className="h-4 w-64" />
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-3">
              {[0, 1, 2, 3, 4, 5, 6].map((item) => (
                <Skeleton key={item} className="h-4 w-16" />
              ))}
            </div>
          </div>
          <Skeleton className="mt-8 h-3 w-56" />
        </div>
      </footer>
    </div>
  );
};

export const LegalDocumentSkeleton = () => {
  const { t } = useTranslation();

  return (
    <article className="animate-pulse space-y-4 pb-8" role="status" aria-busy="true" aria-label={t('common.loading')}>
      <header className="space-y-2">
        <Skeleton className="h-8 w-3/4 rounded-lg" />
        <Skeleton className="h-4 w-full rounded" />
        <Skeleton className="h-3 w-28 rounded" />
      </header>

      <div className="space-y-2 rounded-xl border border-amber-300 bg-[var(--color-warning-bg)] p-3">
        <Skeleton className="h-4 w-40 rounded" />
        <Skeleton className="h-3 w-full rounded" />
      </div>

      <div className="space-y-5 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-6">
        {Array.from({ length: 5 }, (_, index) => (
          <section key={index} className="space-y-2">
            <Skeleton className="h-5 w-2/3 rounded" />
            <Skeleton className="h-3 w-full rounded" />
            <Skeleton className="h-3 w-11/12 rounded" />
          </section>
        ))}
      </div>

      <Skeleton className="h-5 w-36 rounded" />
    </article>
  );
};

/** Centro legal: cabecera, dos documentos y la rejilla de países (`form`, 1→2) con sus alturas finales. */
export const LegalCenterSkeleton = () => {
  const { t } = useTranslation();

  return (
    <div className="space-y-6 pb-8" role="status" aria-busy="true">
      <span className="sr-only">{t('common.loading')}</span>
      <header className="space-y-2">
        <Skeleton className="h-8 w-1/2 rounded-lg" />
        <Skeleton className="h-4 w-full rounded" />
      </header>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => (
          <Skeleton key={index} className="h-32 rounded-2xl" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-44 rounded-2xl" />
        ))}
      </div>
    </div>
  );
};

export const StorefrontPageSkeleton = () => {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen animate-pulse bg-[var(--color-surface)]" role="status" aria-busy="true" aria-label={t('common.loading')}>
      <header className="border-b border-[var(--color-border)]">
        <div className={`${APP_CONTAINER_CLASSES} space-y-4 py-4`}>
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-8 w-36" />
            <Skeleton className="h-11 w-11 rounded-lg lg:hidden" />
            <Skeleton className="hidden h-11 w-36 rounded-full lg:block" />
          </div>
          <Skeleton className="h-11 w-full rounded-xl md:hidden" />
          <Skeleton className="hidden h-11 w-full max-w-lg rounded-xl md:block" />
          <div className="hidden gap-3 overflow-hidden lg:flex">
            <Skeleton className="h-8 w-20 shrink-0 rounded-full" />
            <Skeleton className="h-8 w-24 shrink-0 rounded-full" />
            <Skeleton className="h-8 w-20 shrink-0 rounded-full" />
          </div>
        </div>
      </header>
      <main className={`${APP_CONTAINER_CLASSES} space-y-8 py-8`}>
        <Skeleton className="h-64 w-full rounded-2xl sm:h-80" />
        <div className={RESPONSIVE_GRID.catalog}>
          {[1, 2, 3, 4, 5].map((item) => (
            <Skeleton key={item} className="h-56 rounded-xl" />
          ))}
        </div>
      </main>
    </div>
  );
};

export const StorefrontLegalPolicySkeleton = () => {
  const { t } = useTranslation();

  return (
    <div className={`${PAGE_WIDTH_CLASSES.form} animate-pulse space-y-6 py-8`} role="status" aria-busy="true" aria-label={t('common.loading')}>
      <Skeleton className="h-8 w-2/3 rounded-lg" />
      <div className="space-y-4">
        <Skeleton className="h-4 w-full rounded" />
        <Skeleton className="h-4 w-11/12 rounded" />
        <Skeleton className="h-4 w-10/12 rounded" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-4 w-full rounded" />
        <Skeleton className="h-4 w-11/12 rounded" />
        <Skeleton className="h-4 w-9/12 rounded" />
      </div>
      <Skeleton className="h-5 w-32 rounded" />
    </div>
  );
};
