import { panelPath } from '@/shared/navigation';
import { BrandLogo, Icon, IconButton, SmartLink, TrialStatus } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { isNavItemActive, NAV_GROUPS } from './navigation';
import { useIsDevEnvironmentActive } from '@/shared/config/devEnvironment';
import { SidebarDevPanelButton } from './SidebarDevPanelButton';
import { SidebarLink } from './SidebarLink';
import { useNavBadges } from './useNavBadges';
import { useVisibleNavItems } from './useVisibleNavItems';
import type { RouteAccess } from '../router/access';

interface DesktopSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  pathname: string;
  isRoleAllowed: (access?: RouteAccess) => boolean;
}

export const DesktopSidebar = ({ isOpen, onToggle, pathname, isRoleAllowed }: DesktopSidebarProps) => {
  const { t } = useTranslation();
  const isDevEnvironment = useIsDevEnvironmentActive();
  const { items: visibleItems } = useVisibleNavItems(isRoleAllowed);
  const badges = useNavBadges({
    unread: visibleItems.some((item) => item.badge === 'unread'),
    pending: visibleItems.some((item) => item.badge === 'pending'),
    channels: visibleItems.some((item) => item.badge === 'channels'),
  });
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: visibleItems.filter((item) => item.group === group.id),
  })).filter((group) => group.items.length > 0);

  return (
    <aside
      aria-label={t('layout.sidebarLabel')}
      className={`hidden lg:flex h-full flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-all duration-300 motion-reduce:transition-none z-20 shrink-0 ${
        isOpen ? 'w-64' : 'w-20'
      }`}
    >
      <div
        className={`h-16 border-b border-[var(--color-border)] flex items-center shrink-0 ${
          isOpen ? 'justify-between px-4' : 'justify-center px-2'
        }`}
      >
        {isOpen ? (
          <>
            <SmartLink to={panelPath.root()} className="flex items-center gap-3 overflow-hidden" aria-label={t('common.appName')}>
              <BrandLogo variant="full" className="h-10 w-[168px]" />
            </SmartLink>
            <IconButton
              variant="ghost"
              tooltipPosition="bottom"
              onClick={onToggle}
              aria-expanded="true"
              aria-label={t('layout.collapseSidebar')}
              className="ml-2"
            >
              <Icon name="PanelLeftClose" size="md" variant="muted" />
            </IconButton>
          </>
        ) : (
          <IconButton
            variant="ghost"
            tooltipPosition="right"
            onClick={onToggle}
            aria-expanded="false"
            aria-label={t('layout.expandSidebar')}
            className="group relative"
          >
            <BrandLogo
              variant="mark"
              className="h-6 w-6 transition-opacity duration-150 group-hover:opacity-0 group-focus-visible:opacity-0"
            />
            <Icon
              name="PanelLeftOpen"
              size="md"
              className="absolute opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
          </IconButton>
        )}
      </div>

      {/* Navegación principal, agrupada por bloques funcionales */}
      <nav
        aria-label={t('layout.desktopNavLabel')}
        className={`min-h-0 flex-1 overflow-y-auto scroll-thin overscroll-contain px-3 py-4 ${
          isOpen ? "" : "[scrollbar-gutter:stable_both-edges]"
        }`}
      >
        {groups.map((group, index) => {
          const headingId = `sidebar-group-${group.id}`;
          return (
            <div key={group.id} className={index > 0 ? (isOpen ? 'mt-5' : 'mt-3 border-t border-[var(--color-border)] pt-3') : ''}>
              <p
                id={headingId}
                className={
                  isOpen
                    ? 'mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]'
                    : 'sr-only'
                }
              >
                {t(group.labelKey)}
              </p>
              <ul aria-labelledby={headingId} className="space-y-0.5">
                {group.items.map((item) => (
                  <li key={item.path}>
                    <SidebarLink
                      item={item}
                      isOpen={isOpen}
                      isActive={isNavItemActive(item.path, pathname)}
                      badge={item.badge ? badges[item.badge] : undefined}
                    />
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Fuera del scroll de la lista: siempre a la vista, igual que el pie de suscripción. */}
      {isDevEnvironment && (
        <div
          role="group"
          aria-labelledby="sidebar-dev-heading"
          className="shrink-0 border-t border-dashed border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-3 py-2"
        >
          <p
            id="sidebar-dev-heading"
            className={
              isOpen
                ? 'mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]'
                : 'sr-only'
            }
          >
            {t('layout.badge.devOnly')}
          </p>
          <SidebarDevPanelButton isOpen={isOpen} />
        </div>
      )}

      <TrialStatus collapsed={!isOpen} />
    </aside>
  );
};
