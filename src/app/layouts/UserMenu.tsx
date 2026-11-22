import { useEffect, useRef, useState } from 'react';
import { panelPath } from '@/shared/navigation';
import { APP_VERSION } from '@/shared/config/appVersion.constants';
import { ContactDialog } from '@/app/components/ContactDialog';
import { Avatar, Icon, SmartLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import type { TranslationKey } from '@/shared/i18n/types';
import { useTheme, type ThemeMode } from '@/shared/theme';
import { SetupGuideMenuLink } from '@/features/onboarding';

/** El tema tiene tres estados; alternar solo claro/oscuro perdería «Automático». */
const THEME_OPTIONS: { value: ThemeMode; labelKey: TranslationKey }[] = [
  { value: 'light', labelKey: 'layout.themeLight' },
  { value: 'dark', labelKey: 'layout.themeDark' },
  { value: 'auto', labelKey: 'layout.themeAuto' },
];

interface UserMenuProps {
  userName: string;
  fullName: string | undefined;
  email: string | undefined;
  roleLabel: string;
  canOpenPlan: boolean;
  isDevEnvironment: boolean;
  onLogout: () => void | Promise<void>;
}

/** Menú de cuenta de la cabecera: identidad, tema (claro, oscuro y automático), plan, ayuda y cierre de sesión. */
export const UserMenu = ({ userName, fullName, email, roleLabel, canOpenPlan, isDevEnvironment, onLogout }: UserMenuProps) => {
  const { t } = useTranslation();
  const { themeMode, setThemeMode } = useTheme();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isContactOpen, setIsContactOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close user dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsUserMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  // Divulgación del menú: al salir con el teclado, se cierra.
  useEffect(() => {
    const node = userMenuRef.current;
    if (!node) return undefined;
    const handleFocusOut = (event: FocusEvent) => {
      if (!node.contains(event.relatedTarget as Node | null)) setIsUserMenuOpen(false);
    };
    node.addEventListener('focusout', handleFocusOut);
    return () => node.removeEventListener('focusout', handleFocusOut);
  }, []);

  return (
    <div className="relative" ref={userMenuRef}>
      <button
        type="button"
        onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
        aria-expanded={isUserMenuOpen}
        aria-controls="user-menu"
        aria-label={`${userName}. ${t('layout.userMenu')}`}
        className="flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[var(--color-surface-hover)] transition-colors bg-[var(--color-surface)]"
      >
        <Avatar name={userName} size="sm" />
        <div className="hidden lg:block text-left min-w-0 pr-1">
          <p className="text-xs font-bold text-[var(--color-text)] truncate max-w-[120px]">
            {userName}
          </p>
          <p className="text-[10px] font-semibold text-[var(--color-primary)] capitalize">
            {roleLabel}
          </p>
        </div>
      </button>

      {/* User Dropdown */}
      {isUserMenuOpen && (
        <div id="user-menu" className="absolute right-0 mt-2 w-56 bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-xl p-2 z-50 space-y-1">
          <div className="p-2.5 bg-[var(--color-surface-subtle)] rounded-xl border border-[var(--color-border)] mb-1">
            <p className="text-xs font-bold text-[var(--color-text)] truncate">{fullName}</p>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">{email}</p>
          </div>

          {/* Tres estados: claro, oscuro y automático (sistema). */}
          <div className="px-1 pb-1">
            <p className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)]">
              {t('layout.theme')}
            </p>
            <div
              role="group"
              aria-label={t('layout.theme')}
              className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-1"
            >
              {THEME_OPTIONS.map((option) => {
                const isSelected = themeMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setThemeMode(option.value)}
                    className={`min-h-11 rounded-lg px-1 text-[11px] font-semibold transition-colors ${
                      isSelected
                        ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
                    }`}
                  >
                    {t(option.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          {canOpenPlan && (
            <SmartLink
              to={panelPath.billing()}
              onClick={() => setIsUserMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
            >
              <Icon name="CreditCard" size="sm" variant="muted" />
              <span>{t('layout.planAndBilling')}</span>
            </SmartLink>
          )}

          <SetupGuideMenuLink
            onNavigate={() => setIsUserMenuOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
          />

          <SmartLink
            to={panelPath.accessMethods()}
            onClick={() => setIsUserMenuOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
          >
            <Icon name="KeyRound" size="sm" variant="muted" />
            <span>{t('layout.accessMethods')}</span>
          </SmartLink>

          <SmartLink
            to={panelPath.help()}
            onClick={() => setIsUserMenuOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
          >
            <Icon name="CircleQuestionMark" size="sm" variant="muted" />
            <span>{t('layout.helpCenter')}</span>
          </SmartLink>

          <button
            type="button"
            onClick={() => {
              setIsUserMenuOpen(false);
              setIsContactOpen(true);
            }}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
          >
            <Icon name="Mail" size="sm" variant="muted" />
            <span>{t('layout.contactSupport')}</span>
          </button>

          {isDevEnvironment && (
            <SmartLink
              to={panelPath.designSystem()}
              onClick={() => setIsUserMenuOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] rounded-xl transition-colors"
            >
              <Icon name="Palette" size="sm" variant="muted" />
              <span className="min-w-0 flex-1 truncate">{t('layout.nav.designSystem')}</span>
            </SmartLink>
          )}

          <div className="pt-1 border-t border-[var(--color-border)] mt-1">
            <button
              type="button"
              onClick={() => {
                setIsUserMenuOpen(false);
                void onLogout();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-[var(--color-danger-text)] hover:bg-[var(--color-danger-bg)] rounded-xl transition-colors"
            >
              <Icon name="LogOut" size="sm" />
              <span>{t('layout.logout')}</span>
            </button>
          </div>

          <p className="px-3 pt-1 text-xs text-[var(--color-text-subtle)] text-center font-bold">
            {t('layout.menuMeta', { owner: t('layout.createdBy'), version: APP_VERSION })}
          </p>
        </div>
      )}
      <ContactDialog isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} />
    </div>
  );
};
