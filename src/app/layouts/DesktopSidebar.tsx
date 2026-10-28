import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { SmartLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { ALL_NAV_ITEMS, isNavItemActive, type NavItem } from './navigation';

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
        aria-hidden="true"
      />
      {isOpen && <span className="truncate">{label}</span>}
    </SmartLink>
  );
};

export const DesktopSidebar = ({ isOpen, onToggle, pathname, isRoleAllowed }: DesktopSidebarProps) => {
  const { t } = useTranslation();
  const visibleItems = ALL_NAV_ITEMS.filter((item) => isRoleAllowed(item.roles));

  return (
    <aside
      aria-label={t('layout.sidebarLabel')}
      className={`hidden lg:flex h-full flex-col bg-[var(--color-surface)] border-r border-[var(--color-border)] transition-[width] duration-200 z-20 shrink-0 ${
        isOpen ? 'w-64' : 'w-[72px]'
      }`}
    >
      <div
        className={`border-b border-[var(--color-border)] flex items-center shrink-0 ${
          isOpen ? 'h-16 justify-between px-4' : 'h-14 justify-center px-2'
        }`}
      >
        {isOpen ? (
          <>
            <SmartLink to="/" className="flex items-center gap-3 overflow-hidden" aria-label={t('common.appName')}>
              <div className="w-9 h-9 rounded-xl bg-[var(--color-primary)] text-[var(--color-primary-contrast)] font-black flex items-center justify-center shrink-0 shadow-sm">
                {t('layout.brandInitials')}
              </div>
              <div className="min-w-0">
                <span className="font-extrabold text-base tracking-tight text-[var(--color-text)] block truncate">
                  {t('common.appName')}
                </span>
                <span className="text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider block truncate">
                  {t('layout.brandTagline')}
                </span>
              </div>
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
            className="w-10 h-10 rounded-xl bg-[var(--color-primary)] text-[var(--color-primary-contrast)] flex items-center justify-center shadow-sm hover:opacity-90 transition-opacity"
          >
            <span className="font-black text-sm" aria-hidden="true">
              {t('layout.brandInitials')}
            </span>
          </button>
        )}
      </div>

      {/* Navegación principal */}
      <nav
        aria-label={t('layout.desktopNavLabel')}
        className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 ${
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
    </aside>
  );
};
