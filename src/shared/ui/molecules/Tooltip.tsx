import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { TOOLTIP_BASE, TOOLTIP_GAP_PX, TOOLTIP_POSITION } from './tooltip.styles';

type TooltipPosition = keyof typeof TOOLTIP_POSITION;

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactElement;
  position?: TooltipPosition;
  className?: string;
  /** Si es `true` no se muestra (p. ej. el menú lateral expandido ya enseña el texto). */
  disabled?: boolean;
}

interface Anchor {
  top: number;
  left: number;
  /** Dónde se pinta: un `<dialog>` modal vive en la capa superior y taparía un portal al `body`. */
  host: HTMLElement;
}

const anchorFor = (trigger: Element, position: TooltipPosition): Anchor => {
  const rect = trigger.getBoundingClientRect();
  const host = trigger.closest('dialog') ?? document.body;
  switch (position) {
    case 'top':
      return { top: rect.top - TOOLTIP_GAP_PX, left: rect.left + rect.width / 2, host };
    case 'bottom':
      return { top: rect.bottom + TOOLTIP_GAP_PX, left: rect.left + rect.width / 2, host };
    case 'left':
      return { top: rect.top + rect.height / 2, left: rect.left - TOOLTIP_GAP_PX, host };
    case 'right':
      return { top: rect.top + rect.height / 2, left: rect.right + TOOLTIP_GAP_PX, host };
  }
};

/**
 * Tooltip de texto corto sobre el elemento hijo (cursor o foco de teclado; Escape lo cierra).
 * Se pinta en un portal con posición fija para que ningún contenedor con scroll u `overflow` lo recorte.
 * El envoltorio no genera caja (`contents`), así que no altera el diseño del hijo.
 */
export const Tooltip: React.FC<TooltipProps> = ({
  content,
  children,
  position = 'top',
  className = '',
  disabled = false,
}) => {
  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const show = useCallback(
    (event: React.SyntheticEvent<HTMLElement>) => {
      const trigger = event.currentTarget.firstElementChild;
      if (disabled || !trigger) return;
      setAnchor(anchorFor(trigger, position));
    },
    [disabled, position],
  );
  const hide = useCallback(() => setAnchor(null), []);

  useEffect(() => {
    if (!anchor) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') hide();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [anchor, hide]);

  return (
    <span className="contents" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide}>
      {children}
      {anchor && !disabled
        ? createPortal(
            <div
              role="tooltip"
              ref={(node) => {
                // Posición calculada del disparador (valor dinámico): se asigna por CSSOM, no con atributo style.
                if (!node) return;
                node.style.setProperty('top', `${anchor.top}px`);
                node.style.setProperty('left', `${anchor.left}px`);
              }}
              className={`${TOOLTIP_BASE} ${TOOLTIP_POSITION[position]} ${className}`}
            >
              {content}
            </div>,
            anchor.host,
          )
        : null}
    </span>
  );
};
