import { Icon, SmartLink, useSideTooltip } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { NavItem } from './navigation';
import { NavBadge, useBadgeView } from './NavBadge';
import type { NavBadgeValue } from './useNavBadges';

const DESCRIPTION_SEPARATOR = ' · ';
interface SidebarLinkProps {
  item: NavItem;
  isOpen: boolean;
  isActive: boolean;
  badge?: NavBadgeValue | undefined;
}

/**
 * Enlace del menú lateral. Colapsado, el nombre sale en un tooltip flotante (ver `useSideTooltip`).
 */
export const SidebarLink = ({ item, isOpen, isActive, badge }: SidebarLinkProps) => {
  const { t } = useTranslation();
  const badgeView = useBadgeView(badge);

  const label = t(item.labelKey);
  const devOnlyLabel = item.devOnly ? t('layout.badge.devOnly') : undefined;
  const description = [badgeView?.label, devOnlyLabel].filter(Boolean).join(DESCRIPTION_SEPARATOR);
  const accessibleName = description ? `${label}, ${description}` : label;

  const { triggerRef, triggerProps, tooltip } = useSideTooltip<HTMLAnchorElement>(accessibleName, !isOpen);

  return (
    <>
      <SmartLink
        ref={triggerRef}
        to={item.path}
        aria-label={accessibleName}
        aria-current={isActive ? 'page' : undefined}
        {...triggerProps}
        className={`relative flex min-h-11 items-center gap-3 rounded-lg text-sm transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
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
        <span className="relative flex shrink-0 items-center justify-center">
          <Icon name={item.icon} size="md" variant={isActive ? 'primary' : 'muted'} className="transition-colors" />
          {badgeView && !isOpen && <NavBadge view={badgeView} collapsed />}
        </span>
        {isOpen && (
          <>
            <span className="truncate">{label}</span>
            {devOnlyLabel && (
              <span
                aria-hidden="true"
                className="ml-auto shrink-0 rounded-full border border-[var(--color-border)] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[var(--color-text-muted)]"
              >
                {devOnlyLabel}
              </span>
            )}
            {badgeView && !devOnlyLabel && <NavBadge view={badgeView} collapsed={false} />}
          </>
        )}
      </SmartLink>
      {tooltip}
    </>
  );
};
