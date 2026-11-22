import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Icon } from '../atoms/Icon';
import { IconButton } from './IconButton';
import {
  BACK_TO_TOP_PLACEMENT,
  BACK_TO_TOP_THRESHOLD_PX,
  BACK_TO_TOP_VISIBILITY,
  REDUCED_MOTION_QUERY,
  TABINDEX_ATTRIBUTE,
} from './backToTop.constants';


const RING_RADIUS = 20;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const PERCENT = 100;

export interface BackToTopButtonProps {
  /** Selector del elemento que recibe el foco al llegar arriba (por defecto, el primer encabezado de nivel 1). */
  focusSelector?: string;
  /** Anillo que muestra cuánto del documento ya se leyó. Útil en páginas largas (documentos legales, landing). */
  showProgress?: boolean;
  /** `static` y `alwaysVisible` son para el catálogo `/ui`; en pantallas el botón es fijo y aparece al desplazar. */
  position?: 'fixed' | 'static';
  alwaysVisible?: boolean;
}

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION_QUERY).matches;

const readProgress = (): number => {
  const scrollable = document.documentElement.scrollHeight - window.innerHeight;
  if (scrollable <= 0) return 0;
  return Math.min(PERCENT, Math.max(0, Math.round((window.scrollY / scrollable) * PERCENT)));
};

/**
 * Botón flotante «Volver arriba» (patrón de documento largo): aparece al pasar `BACK_TO_TOP_THRESHOLD_PX`, vuelve con
 * desplazamiento suave (salto inmediato con `prefers-reduced-motion`) y, al activarlo con teclado, devuelve el foco al
 * encabezado. Es un `button` con nombre accesible; el anillo de progreso es decorativo (`aria-hidden`).
 */
export const BackToTopButton = ({
  focusSelector = 'h1',
  showProgress = true,
  position = 'fixed',
  alwaysVisible = false,
}: BackToTopButtonProps) => {
  const { t } = useTranslation();
  const [isPastThreshold, setIsPastThreshold] = useState(false);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (alwaysVisible) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      setIsPastThreshold(window.scrollY > BACK_TO_TOP_THRESHOLD_PX);
      if (showProgress) setProgress(readProgress());
    };
    const onScroll = () => {
      if (frame === 0) frame = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (frame !== 0) window.cancelAnimationFrame(frame);
    };
  }, [alwaysVisible, showProgress]);

  const goToTop = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>) => {
      const isKeyboard = event.detail === 0;
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      if (!isKeyboard) return;
      const target = document.querySelector<HTMLElement>(focusSelector);
      if (!target) return;
      if (!target.hasAttribute(TABINDEX_ATTRIBUTE)) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    },
    [focusSelector],
  );

  const isVisible = alwaysVisible || isPastThreshold;
  const placement = BACK_TO_TOP_PLACEMENT[position];
  const visibility = isVisible ? BACK_TO_TOP_VISIBILITY.shown : BACK_TO_TOP_VISIBILITY.hidden;

  return (
    <div
      className={`${placement} h-11 w-11 transition-[opacity,transform,visibility] duration-200 motion-reduce:transition-none ${visibility}`}
    >
      {showProgress && (
        <svg aria-hidden="true" viewBox="0 0 44 44" className="pointer-events-none absolute inset-0 h-11 w-11 -rotate-90">
          <circle
            cx="22"
            cy="22"
            r={RING_RADIUS}
            fill="none"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="stroke-[var(--color-primary)]"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - progress / PERCENT)}
          />
        </svg>
      )}
      <IconButton
        variant="ghost"
        aria-label={t('ui.backToTop')}
        onClick={goToTop}
        className="h-11 min-h-11 w-11 min-w-11 rounded-full bg-[var(--color-surface)] shadow-lg hover:bg-[var(--color-surface-hover)]"
        tabIndex={isVisible ? 0 : -1}
      >
        <Icon name="ArrowUp" size="sm" />
      </IconButton>
    </div>
  );
};
