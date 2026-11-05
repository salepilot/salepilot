import React from 'react';
import { BackButton, Icon, NoticeBar } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { useOnlineStatus } from '@/shared/hooks';

interface AppearanceEditorChromeProps {
  /** Estado de la apariencia junto al título (insignia y explicación). */
  status?: React.ReactNode;
  /** Acciones de la barra superior (historial, dispositivo, guardar y publicar). */
  actions?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Marco a pantalla completa del editor visual. No usa el shell del panel: la tienda se configura sobre un
 * lienzo amplio y la barra superior concentra el estado y las acciones del diseño.
 */
export const AppearanceEditorChrome: React.FC<AppearanceEditorChromeProps> = ({ status, actions, children }) => {
  const { t } = useTranslation();
  const isOnline = useOnlineStatus();

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[var(--color-surface-subtle)] text-[var(--color-text)]">
      {!isOnline && (
        <NoticeBar
          tone="warning"
          role="alert"
          icon={<Icon name="WifiOff" size="sm" />}
          message={t('layout.offlineBanner')}
        />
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
            <BackButton fallback={panelPath.storeSettings()} size="sm" label={t('storeSettings.appearanceEditor.back')} />
            <div className="min-w-0">
              <h1 tabIndex={-1} className="truncate text-sm font-bold text-[var(--color-text)] outline-none sm:text-base">
                {t('storeSettings.appearanceEditor.title')}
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
