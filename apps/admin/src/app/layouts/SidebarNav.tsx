import { NavLink } from 'react-router-dom';
import { Icon, IconButton, Tooltip } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { CP_PATHS } from '../router/routes.constants';
import { sidebarLinkClasses } from './navigation.constants';
import type { NavGroup } from './useVisibleSections';

interface SidebarNavProps {
  groups: readonly NavGroup[];
  collapsed: boolean;
  onToggle: () => void;
}

/** Menú lateral de escritorio (`lg`+) en bloques; `w-64` expandido y `w-20` solo iconos. */
export const SidebarNav = ({ groups, collapsed, onToggle }: SidebarNavProps) => (
  <aside
    className={`flex shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] transition-[width] duration-200 ${
      collapsed ? 'w-20' : 'w-64'
    }`}
  >
    <div className={`flex h-14 items-center border-b border-[var(--color-border)] px-4 ${collapsed ? 'justify-center' : 'gap-2'}`}>
      <Icon name="ShieldCheck" size="lg" variant="primary" />
      {collapsed ? null : <span className="min-w-0 truncate text-sm font-semibold text-[var(--color-text)]">{t('common.appName')}</span>}
    </div>

    <nav aria-label={t('nav.primaryLabel')} className="flex-1 overflow-y-auto px-3 py-4">
      <ul className="flex flex-col gap-1">
        <li>
          <NavItem to={CP_PATHS.home} icon="House" label={t('nav.items.home')} collapsed={collapsed} end />
        </li>
      </ul>
      {groups.map((group) => (
        <section key={group.block} aria-labelledby={`nav-block-${group.block}`} className="mt-5">
          <h2
            id={`nav-block-${group.block}`}
            className={collapsed ? 'sr-only' : 'mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]'}
          >
            {t(`nav.blocks.${group.block}`)}
          </h2>
          <ul className="flex flex-col gap-1">
            {group.sections.map((section) => (
              <li key={section.id}>
                <NavItem to={section.path} icon={section.icon} label={t(section.navKey)} collapsed={collapsed} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>

    <div className={`border-t border-[var(--color-border)] p-3 ${collapsed ? 'flex justify-center' : ''}`}>
      <IconButton
        aria-label={collapsed ? t('nav.expand') : t('nav.collapse')}
        aria-expanded={!collapsed}
        tooltipPosition="right"
        onClick={onToggle}
        icon={<Icon name={collapsed ? 'PanelLeftOpen' : 'PanelLeftClose'} />}
      />
    </div>
  </aside>
);

interface NavItemProps {
  to: string;
  icon: NavGroup['sections'][number]['icon'] | 'House';
  label: string;
  collapsed: boolean;
  end?: boolean;
}

const NavItem = ({ to, icon, label, collapsed, end = false }: NavItemProps) => (
  <Tooltip content={label} position="right" disabled={!collapsed}>
    <NavLink to={to} end={end} className={({ isActive }) => sidebarLinkClasses(isActive, collapsed)}>
      <Icon name={icon} />
      <span className={collapsed ? 'sr-only' : 'min-w-0 truncate'}>{label}</span>
    </NavLink>
  </Tooltip>
);
