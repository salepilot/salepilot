import { Avatar, Icon, Sheet, SmartLink, TrialStatus } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { requestDevPanelToggle } from '@/shared/config/devPanel';
import { isNavItemActive, type NavItem } from './navigation';

interface MobileMoreSheetProps {
  isOpen: boolean;
  onClose: () => void;
  hasSubscription: boolean;
  userName: string;
  email: string | undefined;
  roleLabel: string;
  items: NavItem[];
  pathname: string;
  isDevEnvironment: boolean;
}

/** Hoja «Más»: navegación secundaria; las acciones de cuenta viven en el menú del avatar. */
export const MobileMoreSheet = ({ isOpen, onClose, hasSubscription, userName, email, roleLabel, items, pathname, isDevEnvironment }: MobileMoreSheetProps) => {
  const { t } = useTranslation();
  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={t('layout.moreOptions')}
      ariaLabel={t('layout.moreOptions')}
      {...(hasSubscription ? { footer: <TrialStatus /> } : {})}
    >
      <div className="space-y-4 pt-1">
        {/* Identidad y rol: en móvil el nombre no cabe en la cabecera. */}
        <div className="p-3.5 bg-[var(--color-surface-subtle)] rounded-2xl border border-[var(--color-border)] flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <Avatar name={userName} size="md" />
            <div className="min-w-0">
              <p className="font-bold text-sm text-[var(--color-text)] truncate">{userName}</p>
              <p className="text-xs text-[var(--color-text-muted)] truncate">{email}</p>
            </div>
          </div>
          <span className="px-2.5 py-1 bg-[var(--color-primary-light)] text-[var(--color-primary)] rounded-full text-xs font-bold shrink-0">
            {roleLabel}
          </span>
        </div>

        {/* Navegación secundaria: lo que no cabe en la barra inferior. */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          {items.map((item) => {
            const isActive = isNavItemActive(item.path, pathname);
            return (
              <SmartLink
                key={item.path}
                to={item.path}
                onClick={onClose}
                className={`flex items-center gap-3 p-3 rounded-xl border transition-colors min-h-[44px] ${
                  isActive
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)]/20 text-[var(--color-primary)] font-semibold'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]'
                }`}
              >
                <Icon name={item.icon} size="md" variant="muted" className="shrink-0" />
                <span className="text-xs font-semibold truncate">{t(item.labelKey)}</span>
              </SmartLink>
            );
          })}
        </div>

        {isDevEnvironment && (
          <button
            type="button"
            onClick={() => {
              onClose();
              requestDevPanelToggle();
            }}
            className="flex w-full items-center gap-3 p-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] transition-colors min-h-[44px] text-xs font-semibold"
          >
            <Icon name="Cog" size="md" variant="muted" className="shrink-0" />
            <span className="truncate">{t('layout.badge.devPanel')}</span>
          </button>
        )}
      </div>
    </Sheet>
  );
};
