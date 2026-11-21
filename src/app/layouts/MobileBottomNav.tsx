import { Icon, SmartLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { isNavItemActive, type NavItem } from './navigation';

interface MobileBottomNavProps {
  items: NavItem[];
  pathname: string;
  isMoreActive: boolean;
  onOpenMore: () => void;
}

/** Barra de navegación fija inferior (< 1024 px): los enlaces principales y «Más». */
export const MobileBottomNav = ({ items, pathname, isMoreActive, onOpenMore }: MobileBottomNavProps) => {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t('layout.mobileNavLabel')}
      className="lg:hidden fixed bottom-0 left-0 right-0 bg-[var(--color-surface)] border-t border-[var(--color-border)] flex justify-around p-2 z-[var(--z-sticky)] shadow-lg safe-padding-bottom"
    >
      {items.map((item) => {
        const isActive = isNavItemActive(item.path, pathname);
        return (
          <SmartLink
            key={item.path}
            to={item.path}
            className={`flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-3 py-1 rounded-xl transition-colors ${
              isActive
                ? 'text-[var(--color-primary)] font-extrabold'
                : 'text-[var(--color-text-muted)] hover:text-[var(--color-primary)]'
            }`}
          >
            <Icon name={item.icon} size="md" />
            <span className="text-[11px] leading-none">{t(item.labelKey)}</span>
          </SmartLink>
        );
      })}

      <button
        type="button"
        onClick={onOpenMore}
        className={`flex flex-col items-center justify-center gap-1 min-h-[44px] min-w-[44px] px-3 py-1 rounded-xl transition-colors ${
          isMoreActive
            ? 'text-[var(--color-primary)] font-extrabold'
            : 'text-[var(--color-text-muted)] hover:text-[var(--color-primary)]'
        }`}
      >
        <Icon name="Menu" size="md" />
        <span className="text-[11px] leading-none">{t('layout.more')}</span>
      </button>
    </nav>
  );
};
