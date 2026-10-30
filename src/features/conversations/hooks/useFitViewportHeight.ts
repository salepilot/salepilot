import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import { DESKTOP_NAV_MEDIA_QUERY } from '@/shared/ui/responsive.constants';

/** Relleno inferior del contenedor del panel: `pb-24` en móvil y `lg:pb-8` en escritorio. */
const MOBILE_BOTTOM_GAP_PX = 96;
const DESKTOP_BOTTOM_GAP_PX = 32;
const MIN_HEIGHT_PX = 320;

/**
 * Ajusta la altura del panel de conversaciones al espacio visible real.
 * Se mide en lugar de calcular con `100dvh` porque la franja de prueba y la cabecera
 * pueden aparecer o desaparecer y cambian el alto disponible.
 */
export const useFitViewportHeight = (ref: RefObject<HTMLElement | null>): void => {
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const apply = () => {
      const desktop = typeof window.matchMedia === 'function'
        ? window.matchMedia(DESKTOP_NAV_MEDIA_QUERY).matches
        : window.innerWidth >= 1024;
      const bottomGap = desktop ? DESKTOP_BOTTOM_GAP_PX : MOBILE_BOTTOM_GAP_PX;
      const available = window.innerHeight - element.getBoundingClientRect().top - bottomGap;
      element.style.height = `${Math.max(MIN_HEIGHT_PX, Math.round(available))}px`;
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
  }, [ref]);
};
