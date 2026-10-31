import { Icon, SmartLink, Tooltip } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { NavItem } from './navigation';
import { NavBadge, useBadgeView } from './NavBadge';
import type { NavBadgeValue } from './useNavBadges';

interface SidebarLinkProps {
  item: NavItem;
  isOpen: boolean;
  isActive: boolean;
  badge?: NavBadgeValue | undefined;
}

/**
 * Enlace del menú lateral. Colapsado, el nombre sale en un tooltip flotante (ver `Tooltip`).
 */
export const SidebarLink = ({ item, isOpen, isActive, badge }: SidebarLinkProps) => {
  const { t } = useTranslation();
  const badgeView = useBadgeView(badge);

  const label = t(item.labelKey);
  const description = badgeView?.label ?? '';
  const accessibleName = description ? `${label}, ${description}` : label;

  return (
    <Tooltip content={accessibleName} position="right" disabled={isOpen}>
      <SmartLink
        to={item.path}
        aria-label={accessibleName}
        aria-current={isActive ? 'page' : undefined}
        className={`relative flex min-h-11 items-center gap-3 rounded-lg text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
          isOpen ? 'px-3' : 'justify-center px-0'
        } ${
          isActive
            ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)] font-semibold'
            : 'text-[var(--color-text-muted)] font-medium hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]'
        }`}
      >
        {isActive && (
          <span
            aria-hidden="true"
            className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--color-primary)]"
          />
        )}
        <span className="relative flex shrink-0 items-center justify-center">
          <Icon
            name={item.icon}
            size="md"
            variant={isActive ? 'primary' : 'muted'}
            strokeWidth={isActive ? 2.25 : 1.75}
            className="transition-colors"
          />
          {badgeView && !isOpen && <NavBadge view={badgeView} collapsed />}
        </span>
        {isOpen && (
          <>
            <span className="truncate">{label}</span>
            {badgeView && <NavBadge view={badgeView} collapsed={false} />}
          </>
        )}
      </SmartLink>
    </Tooltip>
  );
};
