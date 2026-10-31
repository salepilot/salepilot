import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import { DESKTOP_NAV_MEDIA_QUERY } from '@/shared/ui/responsive.constants';

/** Relleno inferior del contenedor del panel: `pb-24` en móvil y `lg:pb-8` en escritorio. */
const MOBILE_BOTTOM_GAP_PX = 96;
const DESKTOP_BOTTOM_GAP_PX = 32;
const MIN_HEIGHT_PX = 320;

export interface FitViewportHeightOptions {
  /** Espacio libre bajo el panel en móvil; por defecto, el `pb-24` del panel. */
  mobileBottomGap?: number;
  /** Espacio libre bajo el panel en escritorio; por defecto, el `lg:pb-8` del panel. */
  desktopBottomGap?: number;
  minHeight?: number;
  /** Cambia cuando el contenido de arriba aparece o desaparece (por ejemplo, un aviso condicional). */
  revision?: number;
}

/**
 * Ajusta la altura de un panel de trabajo al espacio visible real.
 * Se mide en lugar de calcular con `100dvh` porque la franja de prueba y la cabecera
 * pueden aparecer o desaparecer y cambian el alto disponible.
 */
export const useFitViewportHeight = (
  ref: RefObject<HTMLElement | null>,
  options: FitViewportHeightOptions = {},
): void => {
  const {
    mobileBottomGap = MOBILE_BOTTOM_GAP_PX,
    desktopBottomGap = DESKTOP_BOTTOM_GAP_PX,
    minHeight = MIN_HEIGHT_PX,
    revision = 0,
  } = options;

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const apply = () => {
      const desktop = typeof window.matchMedia === 'function'
        ? window.matchMedia(DESKTOP_NAV_MEDIA_QUERY).matches
        : window.innerWidth >= 1024;
      const bottomGap = desktop ? desktopBottomGap : mobileBottomGap;
      const available = window.innerHeight - element.getBoundingClientRect().top - bottomGap;
      element.style.height = `${Math.max(minHeight, Math.round(available))}px`;
    };

    apply();
    window.addEventListener('resize', apply);

    const scrollContainer = element.closest('main');
    const observer = typeof ResizeObserver !== 'undefined' && scrollContainer ? new ResizeObserver(apply) : null;
    if (observer && scrollContainer) observer.observe(scrollContainer);

    return () => {
      window.removeEventListener('resize', apply);
      observer?.disconnect();
    };
  }, [ref, mobileBottomGap, desktopBottomGap, minHeight, revision]);
};
