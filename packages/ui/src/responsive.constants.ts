/**
 * Estrategia responsive única del panel y la tienda (mobile first).
 * Debe coincidir con los tokens `--breakpoint-*` declarados en `packages/ui/src/tokens.css`:
 * base < 640 px · sm 640 px · md 768 px · lg 1024 px · xl 1280 px · 2xl 1536 px.
 */
export const RESPONSIVE_BREAKPOINTS = {
  sm: '40rem',
  md: '48rem',
  lg: '64rem',
  xl: '80rem',
  '2xl': '96rem',
} as const;

/** La navegación lateral del panel y la de la tienda se despliegan desde lg. */
export const DESKTOP_NAV_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.lg})`;
/** Los filtros laterales reemplazan a la hoja desplegable desde lg. */
export const DESKTOP_FILTERS_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.lg})`;
/** Los popovers anclados sustituyen a las hojas inferiores desde sm. */
export const SM_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.sm})`;
/** Desde md la lista de contactos usa tabla o tarjetas según la preferencia guardada. */
export const MD_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.md})`;
/** La tabla de 7 columnas solo cabe sin scroll horizontal desde xl; por debajo, tarjetas. */
export const XL_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS.xl})`;
/** La ficha de contacto inline solo cabe con holgura en pantallas grandes (2xl). */
export const WIDE_DESKTOP_MEDIA_QUERY = `(min-width: ${RESPONSIVE_BREAKPOINTS['2xl']})`;

/** Contenedor común de todas las superficies: 360 px fluidos hasta 1280 px. */
export const APP_CONTAINER_CLASSES =
  'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8';

/**
 * Ancho del contenido de una página. El layout ya aporta contenedor y padding,
 * así que las páginas solo eligen su ancho máximo:
 * - `wide`: listados, dashboards y vistas de trabajo (1280 px).
 * - `detail`: fichas y edición de entidades (1024 px).
 * - `form`: formularios de una columna y documentos (768 px).
 * - `narrow`: confirmaciones y avisos (672 px).
 */
export const PAGE_WIDTH_CLASSES = {
  wide: 'mx-auto w-full max-w-7xl',
  detail: 'mx-auto w-full max-w-5xl',
  form: 'mx-auto w-full max-w-3xl',
  narrow: 'mx-auto w-full max-w-2xl',
} as const;

/**
 * Rejillas semánticas. Se elige una según la densidad del contenido:
 * - `catalog`: catálogos de productos/tarjetas visuales, escala completa 1→5.
 * - `entity`: listados de pedidos, contactos, canales o equipos, 1→4.
 * - `metrics`: indicadores del dashboard, 1→4→5.
 * - `plans`: planes y comparativas de 2 a 3 columnas.
 * - `form`: campos y requisitos, 1→2.
 * - `split`: contenido principal (2/3) y columna lateral (1/3) desde lg; el principal lleva `lg:col-span-2`.
 * - `splitAside`: documento principal y columna lateral fija de 20rem desde lg (editores de políticas).
 * - `documentIndex`: documento largo con índice lateral fijo de 15rem desde lg (términos y privacidad).
 * - `filters`: barra de filtros de un listado, 1→2→4.
 * - `detail`: ficha con dos mitades (galería e información), 1→2 desde lg.
 * - `options`: opciones compactas (variantes), 2→3.
 * - `sidebar`: filtros laterales (1/4) y resultados (3/4) desde lg.
 */
export const RESPONSIVE_GRID = {
  catalog:
    'grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 md:grid-cols-3 md:gap-6 lg:grid-cols-4 2xl:grid-cols-5',
  /** Tienda: dos columnas desde 360 px para que el catálogo no se convierta en una lista larga. */
  storeCatalog:
    'grid grid-cols-2 gap-[calc(0.75rem*var(--store-density,1))] sm:grid-cols-3 sm:gap-[calc(1rem*var(--store-density,1))] md:grid-cols-3 md:gap-[calc(1.25rem*var(--store-density,1))] lg:grid-cols-4 2xl:grid-cols-5',
  /** Categorías del inicio: tarjetas compactas, no una por fila en móvil. */
  storeCategories:
    'grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 md:gap-5 lg:grid-cols-5',
  /** Banners promocionales de la tienda: 1 (ancho completo), 2 (1→2) o 3 (1→2→3) según cuántos haya. */
  storeBannersOne: 'grid grid-cols-1 gap-6',
  storeBannersTwo: 'grid grid-cols-1 gap-6 md:grid-cols-2',
  storeBannersThree: 'grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3',
  /** Tienda minimalista: pocas tarjetas grandes y mucho aire, 1→2. */
  storeMinimal: 'grid grid-cols-1 gap-8 sm:grid-cols-2 sm:gap-10',
  /** Tienda visual: imágenes grandes, 2 columnas desde 360 px → 3 (md) → 4 (xl). */
  storeVisual: 'grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 xl:grid-cols-4',
  entity: 'grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 2xl:grid-cols-4',
  metrics: 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-5',
  plans: 'grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3',
  form: 'grid grid-cols-1 gap-4 sm:grid-cols-2',
  split: 'grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8',
  /** Documento principal y una columna lateral fija de 20rem desde lg (editores de políticas). */
  splitAside: 'grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]',
  /** Documento largo con índice lateral fijo de 15rem (240 px) desde lg: términos y privacidad de la app. */
  documentIndex: 'grid grid-cols-1 gap-6 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8',
  filters: 'grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4',
  detail: 'grid grid-cols-1 items-start gap-8 lg:grid-cols-2 lg:gap-12',
  options: 'grid grid-cols-2 gap-2 sm:grid-cols-3',
  sidebar: 'grid grid-cols-1 gap-6 lg:grid-cols-4 lg:gap-8',
} as const;

/**
 * Densidad de las cuadrículas de los listados (la elige cada persona; ver `useGridDensity`).
 * Mínimo 3 y máximo 6, siempre recortado por el ancho: 1 columna en móvil, 2 en `sm`, 3 en `md`,
 * hasta 4 en `lg`, 5 en `xl` y 6 en `2xl`. Las clases son literales para que Tailwind las detecte.
 */
export const GRID_COLUMNS_OPTIONS = [3, 4, 5, 6] as const;
export type GridColumns = (typeof GRID_COLUMNS_OPTIONS)[number];
export const GRID_COLUMNS_MIN = 3;
export const GRID_COLUMNS_MAX = 6;
export const GRID_COLUMNS_BY_CHOICE: Record<GridColumns, string> = {
  3: 'grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 md:grid-cols-3 md:gap-6',
  4: 'grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 md:grid-cols-3 md:gap-6 lg:grid-cols-4',
  5: 'grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 md:grid-cols-3 md:gap-6 lg:grid-cols-4 xl:grid-cols-5',
  6: 'grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 md:grid-cols-3 md:gap-6 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6',
};

/** Listados que recuerdan por separado su vista y sus columnas (clave de la preferencia). */
export const LIST_IDS = [
  'catalog',
  'orders',
  'contacts',
  'conversations',
  'channels',
  'integrations',
  'botChannels',
  'storefront',
  'showcase',
] as const;
export type ListId = (typeof LIST_IDS)[number];

/** Vistas de un listado con tabla y tarjetas (ver `useListViewMode` y `ViewModeToggle`). */
export const LIST_VIEW_MODES = ['table', 'cards'] as const;
export type ListViewMode = (typeof LIST_VIEW_MODES)[number];
