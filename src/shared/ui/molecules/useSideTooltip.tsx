import { useCallback, useRef, useState, type ReactPortal } from 'react';
import { createPortal } from 'react-dom';

const TOOLTIP_GAP_PX = 12;

interface TooltipAnchor {
  top: number;
  left: number;
}

interface SideTooltip<T extends HTMLElement> {
  /** Se asigna al elemento que dispara el tooltip. */
  triggerRef: React.RefObject<T | null>;
  /** Se esparcen sobre el elemento: cursor y foco de teclado. */
  triggerProps: {
    onMouseEnter: () => void;
    onMouseLeave: () => void;
    onFocus: () => void;
    onBlur: () => void;
  };
  /** Tooltip a renderizar junto al disparador (`null` si no está visible). */
  tooltip: ReactPortal | null;
}

/**
 * Tooltip a la derecha del elemento, para menús laterales colapsados. Se pinta en un portal con posición
 * fija porque el contenedor del menú hace scroll y recortaría un tooltip absoluto.
 */
export const useSideTooltip = <T extends HTMLElement>(content: string, enabled: boolean): SideTooltip<T> => {
  const triggerRef = useRef<T>(null);
  const [anchor, setAnchor] = useState<TooltipAnchor | null>(null);

  const show = useCallback(() => {
    if (!enabled || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setAnchor({ top: rect.top + rect.height / 2, left: rect.right + TOOLTIP_GAP_PX });
  }, [enabled]);
  const hide = useCallback(() => setAnchor(null), []);

  const tooltip =
    anchor && enabled
      ? createPortal(
          <div
            role="tooltip"
            ref={(node) => {
              // Posición calculada del disparador (valor dinámico): se asigna por CSSOM, no con atributo style.
              if (!node) return;
              node.style.setProperty('top', `${anchor.top}px`);
              node.style.setProperty('left', `${anchor.left}px`);
            }}
            className="pointer-events-none fixed z-[var(--z-dropdown)] -translate-y-1/2 whitespace-nowrap rounded-lg bg-gray-900 px-2.5 py-1.5 text-xs font-medium text-white shadow-md dark:bg-gray-800"
          >
            {content}
          </div>,
          document.body,
        )
      : null;

  return { triggerRef, triggerProps: { onMouseEnter: show, onMouseLeave: hide, onFocus: show, onBlur: hide }, tooltip };
};
