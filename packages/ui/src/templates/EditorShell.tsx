import React from 'react';
import { useTranslation } from '../i18n/index';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { BackButton } from '../molecules/BackButton';
import { NoticeBar } from '../molecules/NoticeBar';
import { ErrorState } from '../molecules/ErrorState';
import { Icon } from '../atoms/Icon';
import { Skeleton } from '../atoms/Skeleton';
import { Sheet } from '../organisms/Sheet';

const DESKTOP_QUERY = '(min-width: 1024px)';

export interface EditorShellProps {
  /** Título de la pantalla (sustantivo); recibe el foco al cargar la ruta. */
  title: string;
  /** Destino del retorno cuando no hay historial. */
  backFallback: string;
  backLabel: string;
  /** Estado del borrador junto al título (insignia y explicación). */
  status?: React.ReactNode;
  /** Acciones de la barra superior (historial, dispositivo, guardar y publicar). */
  actions?: React.ReactNode;
  /** Ocupa el alto de su contenedor en lugar de la pantalla (catálogo de componentes). */
  contained?: boolean;
  children: React.ReactNode;
}

/**
 * Patrón P11: marco a pantalla completa de un editor con vista previa. No usa el shell del panel; la barra
 * superior concentra el estado y las acciones del ciclo borrador, publicar e historial.
 */
export const EditorShell: React.FC<EditorShellProps> = ({ title, backFallback, backLabel, status, actions, contained = false, children }) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();

  return (
    <div className={`flex ${contained ? 'h-full' : 'h-[100dvh]'} flex-col overflow-hidden bg-[var(--color-surface-subtle)] text-[var(--color-text)]`}>
      {!isOnline && (
        <NoticeBar tone="warning" role="alert" icon={<Icon name="WifiOff" size="sm" />} message={t('layout.offlineBanner')} />
      )}

      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-[100] focus:rounded-xl focus:bg-[var(--color-primary)] focus:px-4 focus:py-2.5 focus:font-bold focus:text-[var(--color-primary-contrast)] focus:shadow-2xl focus:outline-none"
      >
        {t('layout.skipToContent')}
      </a>

      <header className="z-20 shrink-0 border-b border-[var(--color-border)] bg-[var(--color-surface)] shadow-xs">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 sm:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <BackButton fallback={backFallback} size="sm" label={backLabel} />
            <div className="min-w-0">
              <h1 tabIndex={-1} className="truncate text-sm font-bold text-[var(--color-text)] outline-none sm:text-base">
                {title}
              </h1>
              {status && <div className="mt-0.5">{status}</div>}
            </div>
          </div>
          {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div>}
        </div>
      </header>

      <main id="main-content" className="flex min-h-0 flex-1 overflow-hidden">
        {children}
      </main>
    </div>
  );
};

export interface EditorWorkspaceProps {
  /** Panel de tareas; recibe `isDesktop` para decidir si ofrece el botón de vista previa. */
  panel: (isDesktop: boolean) => React.ReactNode;
  /** Lienzo con la vista previa; `inSheet` indica que va dentro de la hoja inferior (móvil). */
  canvas: (inSheet: boolean) => React.ReactNode;
  /** Ensancha el panel cuando hay una tarea abierta. */
  panelWide?: boolean;
  canvasLabel: string;
  canvasHint?: string;
  /** Atributos `data-*` para anclar el recorrido de ayuda al lienzo. */
  canvasDataAttributes?: Record<string, string>;
  isPreviewOpen: boolean;
  onPreviewClose: () => void;
  previewSheetTitle: string;
}

/**
 * Distribución del editor: desde `lg` panel y lienzo lado a lado; por debajo, el panel ocupa toda la pantalla y
 * la vista previa se abre en una hoja inferior.
 */
export const EditorWorkspace: React.FC<EditorWorkspaceProps> = ({
  panel,
  canvas,
  panelWide = false,
  canvasLabel,
  canvasHint,
  canvasDataAttributes,
  isPreviewOpen,
  onPreviewClose,
  previewSheetTitle,
}) => {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  return (
    <>
      {isDesktop ? (
        <>
          <aside
            className={`shrink-0 overflow-y-auto border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-[width] motion-reduce:transition-none ${
              panelWide ? 'w-[26rem] xl:w-[34rem]' : 'w-[22rem] xl:w-[24rem]'
            }`}
          >
            {panel(true)}
          </aside>
          <section {...canvasDataAttributes} className="min-w-0 flex-1 overflow-hidden p-4 xl:p-6">
            <div className="mx-auto flex h-full max-w-[1400px] flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">{canvasLabel}</p>
                {canvasHint && <p className="text-xs text-[var(--color-text-muted)]">{canvasHint}</p>}
              </div>
              <div className="min-h-0 flex-1">{canvas(false)}</div>
            </div>
          </section>
        </>
      ) : (
        <div className="w-full overflow-y-auto bg-[var(--color-surface)]">{panel(false)}</div>
      )}

      <Sheet isOpen={isPreviewOpen} onClose={onPreviewClose} title={previewSheetTitle} ariaLabel={previewSheetTitle} position="bottom">
        <div className="h-[60vh] min-h-[20rem]">{canvas(true)}</div>
      </Sheet>
    </>
  );
};

/** Esqueleto del editor con las dimensiones finales: un solo contenedor `status` con texto para lectores. */
export const EditorSkeleton: React.FC = () => {
  const { t } = useTranslation();
  return (
    <div className="flex w-full min-h-0" role="status" aria-busy="true">
      <span className="sr-only">{t('common.loading')}</span>
      <div className="hidden w-[22rem] shrink-0 space-y-4 border-r border-[var(--color-border)] bg-[var(--color-surface)] p-6 lg:block xl:w-[24rem]">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-40 w-full rounded-xl" />
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
      <div className="min-w-0 flex-1 p-4 xl:p-6">
        <Skeleton className="h-[70vh] w-full rounded-2xl" />
      </div>
    </div>
  );
};

export interface EditorLoadErrorProps {
  title: string;
  message: string;
  error: unknown;
  /** Sin reintento cuando repetir no ayuda (por ejemplo, falta de permiso). */
  onRetry?: () => void;
}

/** Error de carga del editor con `requestId` y, si procede, reintento. */
export const EditorLoadError: React.FC<EditorLoadErrorProps> = ({ title, message, error, onRetry }) => (
  <div className="mx-auto w-full max-w-xl self-center p-6">
    <ErrorState title={title} message={message} error={error} {...(onRetry ? { onRetry } : {})} />
  </div>
);
