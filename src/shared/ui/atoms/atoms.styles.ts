/** Clases de los átomos del Design System (valores de tema, no texto visible). */
export const BUTTON_BASE =
  'relative inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium rounded-xl transition-colors duration-200 min-h-11 min-w-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98]';

export const BUTTON_SIZES = {
  sm: 'py-1.5 px-3 text-xs min-h-11',
  md: 'py-2.5 px-4 text-sm min-h-11',
  lg: 'py-3.5 px-6 text-base min-h-12',
} as const;

export const BUTTON_VARIANTS = {
  primary: 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] hover:bg-[var(--color-primary-hover)] shadow-sm',
  secondary: 'bg-[var(--color-surface-subtle)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] border border-[var(--color-border)]',
  danger: 'bg-[var(--color-danger)] text-[var(--color-text-inverse)] hover:opacity-90 shadow-sm',
  outline: 'bg-transparent border border-[var(--color-border)] text-[var(--color-text)] hover:bg-[var(--color-surface-hover)]',
  ghost: 'bg-transparent text-[var(--color-text)] hover:bg-[var(--color-surface-hover)] shadow-none',
  /** Sobre una superficie primaria (portada de la tienda): fondo claro y texto del color de marca. */
  inverse: 'bg-[var(--primary-color-contrast)] text-[var(--primary-color)] hover:opacity-90 shadow-sm',
} as const;

export const ICON_BUTTON_BASE =
  'inline-flex items-center justify-center rounded-xl transition-colors duration-200 min-h-11 min-w-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--color-primary)] disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.96]';

export const ICON_BUTTON_SIZES = {
  sm: 'w-11 h-11 text-xs',
  md: 'w-11 h-11 text-sm',
  lg: 'w-12 h-12 text-base',
} as const;

/** Nombre de depuración del átomo (identificador, no texto visible). */
export const ICON_BUTTON_DISPLAY_NAME = 'IconButton';

export const BADGE_VARIANTS = {
  success: 'bg-[var(--color-success-bg)] text-[var(--color-success-text)] border border-[var(--color-success-text)]/20',
  warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)] border border-[var(--color-warning-text)]/20',
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)] border border-[var(--color-info-text)]/20',
  danger: 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] border border-[var(--color-danger-text)]/20',
  primary: 'bg-[var(--color-primary-light)] text-[var(--color-primary)] border border-[var(--color-primary)]/20',
  neutral: 'bg-[var(--color-surface-subtle)] text-[var(--color-text-muted)] border border-[var(--color-border)]',
} as const;

export const BADGE_SIZES = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-1 text-xs',
} as const;

export const AVATAR_SIZES = {
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg',
} as const;

export const SKELETON_BASE = 'animate-pulse bg-[var(--color-border)]';
export const SKELETON_VARIANTS = {
  text: 'h-4 w-full rounded',
  circular: 'rounded-full',
  rectangular: 'rounded-xl',
} as const;

export const SPINNER_SIZES = {
  sm: 'w-4 h-4 border-2',
  md: 'w-6 h-6 border-2',
  lg: 'w-8 h-8 border-3',
} as const;

export const ICON_BASE = 'shrink-0 select-none transition-colors duration-150';
export const ICON_DISPLAY_NAME = 'Icon';

export const ICON_SIZES = {
  '2xs': 'w-3 h-3',
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-5 h-5',
  lg: 'w-6 h-6',
  xl: 'w-8 h-8',
  '2xl': 'w-10 h-10',
  '3xl': 'w-12 h-12',
} as const;

export const ICON_NUMERIC_SIZES = {
  '2xs': 12,
  xs: 14,
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  '2xl': 40,
  '3xl': 48,
} as const;

export const ICON_VARIANTS = {
  default: '',
  muted: 'text-[var(--color-text-muted)]',
  primary: 'text-[var(--color-primary)]',
  success: 'text-[var(--color-success-text)]',
  warning: 'text-[var(--color-warning-text)]',
  danger: 'text-[var(--color-danger)]',
  inverse: 'text-[var(--color-text-inverse)]',
} as const;

