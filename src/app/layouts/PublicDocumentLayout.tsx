import { Outlet } from 'react-router-dom';
import { panelPath, useHistoryScrollRestoration } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';
import { BackToTopButton, BrandLogo, SmartLink } from '@/shared/ui';
import { APP_CONTAINER_CLASSES } from '@/shared/ui/responsive.constants';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';

/**
 * Marco público para documentos legales: marca, contenido centrado y navegación por historial.
 * No usa AuthLayout ni AppLayout: no forma parte del panel privado ni del registro.
 */
export const PublicDocumentLayout = () => {
  const { t } = useTranslation();
  useRouteFocusAndTitle();
  useHistoryScrollRestoration();

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[var(--color-surface-subtle)] text-[var(--color-text)]">
      <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className={`${APP_CONTAINER_CLASSES} flex items-center py-4`}>
          <SmartLink to={panelPath.root()} className="flex rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]" aria-label={t('common.appName')}>
            <BrandLogo variant="full" className="h-10 w-[168px]" />
          </SmartLink>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <div className={`${APP_CONTAINER_CLASSES} py-6 lg:py-10`}>
          <div className="mx-auto w-full max-w-3xl">
            <Outlet />
          </div>
        </div>
      </main>
      <BackToTopButton />
    </div>
  );
};
