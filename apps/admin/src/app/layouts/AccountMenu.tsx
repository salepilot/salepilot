import { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Icon, type IconName } from '@salepilot/ui';
import { useSession } from '@/features/auth';
import { useDismiss } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { useTheme, type ThemeMode } from '@/shared/theme';
import { RoleBadge } from '@/shared/ui';
import { CP_PATHS } from '../router/routes.constants';

const THEME_OPTIONS: readonly { mode: ThemeMode; icon: IconName; label: 'account.themeLight' | 'account.themeDark' | 'account.themeAuto' }[] = [
  { mode: 'light', icon: 'Sun', label: 'account.themeLight' },
  { mode: 'dark', icon: 'Moon', label: 'account.themeDark' },
  { mode: 'auto', icon: 'Monitor', label: 'account.themeAuto' },
];

const initialOf = (name: string): string => Array.from(name.trim())[0]?.toUpperCase() ?? '';

/** Menú de la cuenta: nombre, correo, rol, tema y cierre de sesión. El nombre vacío o muy largo no rompe el diseño. */
export const AccountMenu = () => {
  const { account, signOut, signingOut } = useSession();
  const { themeMode, setThemeMode } = useTheme();
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useDismiss(containerRef, open, () => setOpen(false), triggerRef);

  if (!account) return null;
  const displayName = account.fullName.trim() || t('common.unnamedAccount');

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={t('account.menuLabel')}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 min-w-11 items-center gap-2 rounded-xl px-1.5 transition-colors hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
      >
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-light)] text-sm font-semibold text-[var(--color-primary)]"
        >
          {initialOf(displayName)}
        </span>
        <span className="hidden max-w-40 truncate text-sm font-medium text-[var(--color-text)] sm:block">{displayName}</span>
        <Icon name="ChevronDown" size="sm" />
      </button>

      {open ? (
        <div
          id={panelId}
          className="absolute right-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 shadow-lg"
        >
          <p className="break-words text-sm font-semibold text-[var(--color-text)]">{displayName}</p>
          <p className="mb-2 break-all text-xs text-[var(--color-text-muted)]">{account.email}</p>
          <RoleBadge role={account.role} />

          <Link
            to={CP_PATHS.accountSecurity}
            onClick={() => setOpen(false)}
            className="mt-3 flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-medium text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]"
          >
            <Icon name="KeyRound" size="sm" />
            {t('account.security')}
          </Link>

          <fieldset className="mt-4">
            <legend className="mb-1.5 text-xs font-medium text-[var(--color-text-muted)]">{t('account.themeLabel')}</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {THEME_OPTIONS.map((option) => (
                <button
                  key={option.mode}
                  type="button"
                  aria-pressed={themeMode === option.mode}
                  onClick={() => setThemeMode(option.mode)}
                  className={`flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl border text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
                    themeMode === option.mode
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)]'
                  }`}
                >
                  <Icon name={option.icon} size="sm" />
                  {t(option.label)}
                </button>
              ))}
            </div>
          </fieldset>

          <Button variant="outline" fullWidth className="mt-4" isLoading={signingOut} onClick={() => void signOut()}>
            <Icon name="LogOut" size="sm" />
            {signingOut ? t('account.signingOut') : t('account.signOut')}
          </Button>
        </div>
      ) : null}
    </div>
  );
};
