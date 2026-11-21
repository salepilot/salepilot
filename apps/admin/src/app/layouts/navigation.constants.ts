import type { IconName } from '@salepilot/ui';
import type { TranslationKey } from '@/shared/i18n';
import { CP_PATHS, CP_SECTIONS, MOBILE_BAR_VISIBLE, type CpSection } from '../router/routes.constants';

/** Clases de un enlace del menú lateral según esté activo o el menú, contraído. */
export const sidebarLinkClasses = (active: boolean, collapsed: boolean): string =>
  `flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
    collapsed ? 'justify-center' : ''
  } ${
    active
      ? 'bg-[var(--color-primary-light)] text-[var(--color-primary)]'
      : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text)]'
  }`;

/** Clases de una pestaña de la barra inferior móvil. */
export const mobileTabClasses = (active: boolean): string =>
  `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[0.6875rem] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-primary)] ${
    active ? 'text-[var(--color-primary)]' : 'text-[var(--color-text-muted)]'
  }`;

/** Clases de un enlace dentro del panel «Más» de la barra móvil. */
export const mobileMoreLinkClasses = (active: boolean): string =>
  `flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)] ${
    active
      ? 'border-[var(--color-primary)] bg-[var(--color-primary-light)] text-[var(--color-primary)]'
      : 'border-[var(--color-border)] text-[var(--color-text)]'
  }`;

export interface BarItem {
  key: string;
  to: string;
  icon: IconName;
  navKey: TranslationKey;
  end: boolean;
  /** Sección de fase futura (solo desarrollo): se muestra desactivada y rotulada. */
  disabled: boolean;
}

/** Elementos de la barra móvil: Inicio y las secciones permitidas; los que no caben pasan a «Más». */
export const buildMobileItems = (sections: readonly CpSection[]): { bar: BarItem[]; rest: BarItem[] } => {
  const items: BarItem[] = [
    { key: 'home', to: CP_PATHS.home, icon: 'House', navKey: 'nav.items.home', end: true, disabled: false },
    // Las de fase futura van al final para que la barra inferior conserve las reales.
    ...[...sections]
      .sort((a, b) => Number(a.phase === 'future') - Number(b.phase === 'future'))
      .map((section) => ({ key: section.id, to: section.path, icon: section.icon, navKey: section.navKey, end: false, disabled: section.phase === 'future' })),
  ];
  const needsMore = items.length > MOBILE_BAR_VISIBLE + 1;
  return needsMore ? { bar: items.slice(0, MOBILE_BAR_VISIBLE), rest: items.slice(MOBILE_BAR_VISIBLE) } : { bar: items, rest: [] };
};

/** Referencia para que `CP_SECTIONS` quede como única fuente de las secciones del menú. */
export const NAV_SECTION_COUNT = CP_SECTIONS.length;
