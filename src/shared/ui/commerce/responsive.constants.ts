/**
 * Estrategia responsive de la tienda. Debe coincidir con los tokens
 * `--breakpoint-*` declarados en `src/index.css` (Tailwind v4):
 * base < 640 px · sm 640 px · md 768 px · lg 1024 px · xl 1280 px · 2xl 1536 px.
 */
export const RESPONSIVE_BREAKPOINTS = {
  sm: '40rem',
  md: '48rem',
  lg: '64rem',
  xl: '80rem',
  '2xl': '96rem',
} as const;

/** La navegación y los filtros laterales se despliegan juntos a partir de tablet horizontal/desktop. */
export const DESKTOP_NAV_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.lg})`;
export const DESKTOP_FILTERS_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.lg})`;
