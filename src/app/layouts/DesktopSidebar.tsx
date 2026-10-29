import { ChevronsLeft } from 'lucide-react';
import { panelPath } from '@/shared/navigation';
import { BrandLogo, SmartLink, TrialStatus } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { isNavItemActive, type NavItem } from './navigation';
import { useVisibleNavItems } from './useVisibleNavItems';

interface DesktopSidebarProps {
  isOpen: boolean;
  onToggle: () => void;
  pathname: string;
  isRoleAllowed: (roles?: string[]) => boolean;
}

interface SidebarLinkProps {
  item: NavItem;
  isOpen: boolean;
  isActive: boolean;
}

const SidebarLink = ({ item, isOpen, isActive }: SidebarLinkProps) => {
  const { t } = useTranslation();
  const label = t(item.labelKey);

  return (
    <SmartLink
      to={item.path}
      title={isOpen ? undefined : label}
      aria-label={isOpen ? undefined : label}
      aria-current={isActive ? 'page' : undefined}
      className={`relative flex items-center gap-3 rounded-lg text-sm transition-colors ${
        isOpen ? 'min-h-[40px]' : 'min-h-[30px]'
      } ${
        isOpen ? 'px-3' : 'justify-center px-0'
      } ${
        isActive
          ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] font-bold'
          : 'text-[var(--color-text-muted)] font-medium hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]'
      }`}
    >
      {isActive && (
        <span
          aria-hidden="true"
          className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--color-primary)]"
        />
      )}
      <item.icon
        className={`shrink-0 ${isOpen ? 'w-5 h-5' : 'w-[17.6px] h-[17.6px]'}`}
        aria-hidden
      />
      {isOpen && <span className="truncate">{label}</span>}
    </SmartLink>
  );
};

export const DesktopSidebar = ({ isOpen, onToggle, pathname, isRoleAllowed }: DesktopSidebarProps) => {
  const { t } = useTranslation();
  const { items: visibleItems } = useVisibleNavItems(isRoleAllowed);

  return (
    <aside
      aria-label={t('layout.sidebarLabel')}
      className={`hidden lg:flex h-full flex-col bg-[var(--color-surface)] transition-[width] duration-200 z-20 shrink-0 ${
        isOpen ? 'w-64' : 'w-[72px]'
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
            <button
              type="button"
              onClick={onToggle}
              aria-expanded="true"
              aria-label={t('layout.collapseSidebar')}
              title={t('layout.collapseSidebar')}
              className="ml-2 min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)] transition-colors"
            >
              <ChevronsLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded="false"
            aria-label={t('layout.expandSidebar')}
            title={t('layout.expandSidebar')}
            className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-[var(--color-surface-hover)] transition-colors"
          >
            <BrandLogo variant="mark" className="h-10 w-10" />
          </button>
        )}
      </div>

      {/* Navegación principal */}
      <nav
        aria-label={t('layout.desktopNavLabel')}
        className={`min-h-0 flex-1 overflow-y-auto scroll-thin overscroll-contain px-3 ${
          isOpen ? 'py-4' : 'py-2'
        }`}
      >
        <ul className={isOpen ? 'space-y-0.5' : 'space-y-0'}>
          {visibleItems.map((item) => (
            <li key={item.path}>
              <SidebarLink
                item={item}
                isOpen={isOpen}
                isActive={isNavItemActive(item.path, pathname)}
              />
            </li>
          ))}
        </ul>
      </nav>

      <TrialStatus variant="card" collapsed={!isOpen} />
    </aside>
  );
};
