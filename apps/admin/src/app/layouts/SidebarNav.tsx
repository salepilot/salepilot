import { NavLink } from 'react-router-dom';
import { Icon } from '@salepilot/ui';
import { t } from '@/shared/i18n';
import { CP_PATHS } from '../router/routes.constants';
import { sidebarLinkClasses } from './navigation.constants';
import type { NavGroup } from './useVisibleSections';

interface SidebarNavProps {
  groups: readonly NavGroup[];
}

/** Menú lateral de escritorio (`lg`+) en bloques, sin pie: el estado del plan es del panel de negocio, no del Control Plane. */
export const SidebarNav = ({ groups }: SidebarNavProps) => (
  <aside className="flex w-64 shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)]">
    <div className="flex h-14 items-center gap-2 border-b border-[var(--color-border)] px-4">
      <Icon name="ShieldCheck" size="lg" variant="primary" />
      <span className="min-w-0 truncate text-sm font-semibold text-[var(--color-text)]">{t('common.appName')}</span>
    </div>

    <nav aria-label={t('nav.primaryLabel')} className="flex-1 overflow-y-auto px-3 py-4">
      <ul className="flex flex-col gap-1">
        <li>
          <NavItem to={CP_PATHS.home} icon="House" label={t('nav.items.home')} end />
        </li>
      </ul>
      {groups.map((group) => (
        <section key={group.block} aria-labelledby={`nav-block-${group.block}`} className="mt-5">
          <h2
            id={`nav-block-${group.block}`}
            className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-subtle)]"
          >
            {t(`nav.blocks.${group.block}`)}
          </h2>
          <ul className="flex flex-col gap-1">
            {group.sections.map((section) => (
              <li key={section.id}>
                <NavItem to={section.path} icon={section.icon} label={t(section.navKey)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </nav>
  </aside>
);

interface NavItemProps {
  to: string;
  icon: NavGroup['sections'][number]['icon'] | 'House';
  label: string;
  end?: boolean;
}

const NavItem = ({ to, icon, label, end = false }: NavItemProps) => (
  <NavLink to={to} end={end} className={({ isActive }) => sidebarLinkClasses(isActive)}>
    <Icon name={icon} />
    <span className="min-w-0 truncate">{label}</span>
  </NavLink>
);
