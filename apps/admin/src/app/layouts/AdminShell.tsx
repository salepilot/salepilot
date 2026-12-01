import { Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { APP_CONTAINER_CLASSES, DESKTOP_NAV_MEDIA_QUERY, Icon } from '@salepilot/ui';
import { InactivityDialog, useSession } from '@/features/auth';
import { ImpersonationBanner } from '@/features/users';
import { useMediaQuery } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { EnvironmentBanner, RoleBadge } from '@/shared/ui';
import { RouteSkeleton } from '../components/RouteSkeleton';
import { AccountMenu } from './AccountMenu';
import { MobileNav } from './MobileNav';
import { SidebarNav } from './SidebarNav';
import { useVisibleSections } from './useVisibleSections';

export const MAIN_CONTENT_ID = 'contenido-principal';

/**
 * Shell autenticado del Control Plane: banner de entorno, menú lateral por bloques (desde `lg`) o barra inferior
 * (por debajo), barra superior con rol y menú de cuenta. Una sola vista de navegación montada a la vez.
 */
export const AdminShell = () => {
  const { account } = useSession();
  const { sections, groups } = useVisibleSections();
  const isDesktop = useMediaQuery(DESKTOP_NAV_MEDIA_QUERY);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex h-dvh flex-col bg-[var(--color-surface-subtle)] text-[var(--color-text)]">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-[var(--color-surface)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--color-primary)]"
      >
        {t('common.skipToContent')}
      </a>
      <EnvironmentBanner />
      <ImpersonationBanner />
      <div className="flex min-h-0 flex-1">
        {isDesktop ? <SidebarNav groups={groups} collapsed={collapsed} onToggle={() => setCollapsed((value) => !value)} /> : null}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-surface)] px-4">
            {isDesktop ? (
              <span />
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <Icon name="ShieldCheck" size="lg" variant="primary" />
                <span className="hidden min-w-0 truncate text-sm font-semibold sm:block">{t('common.appName')}</span>
              </div>
            )}
            <div className="flex min-w-0 items-center gap-2">
              {account ? <RoleBadge role={account.role} className="max-w-40" /> : null}
              <AccountMenu />
            </div>
          </header>
          <main id={MAIN_CONTENT_ID} tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto outline-none">
            <div className={`${APP_CONTAINER_CLASSES} py-6`}>
              <Suspense fallback={<RouteSkeleton />}>
                <Outlet />
              </Suspense>
            </div>
          </main>
          {isDesktop ? null : <MobileNav sections={sections} />}
        </div>
      </div>
      <InactivityDialog />
    </div>
  );
};
