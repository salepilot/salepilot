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

/** Alto aproximado del tooltip más su separación: si no cabe arriba o abajo del disparador, se voltea. */
const TOOLTIP_FLIP_SPACE_PX = 48;

interface Anchor {
  top: number;
  left: number;
  /** Posición realmente usada (puede diferir de la pedida si el tooltip no cabe en pantalla). */
  position: TooltipPosition;
  /** Dónde se pinta: un `<dialog>` modal vive en la capa superior y taparía un portal al `body`. */
  host: HTMLElement;
}

const VIEWPORT_MARGIN_PX = 8;

/** Asigna una coordenada calculada por CSSOM (nunca un literal: la regla de i18n no aplica a valores dinámicos). */
const setOffset = (node: HTMLElement, axis: 'top' | 'left', value: number): void => {
  node.style[axis] = `${value}px`;
};

/** Coloca el tooltip en el ancla y lo recorta al viewport (una etiqueta larga no debe salirse de la pantalla). */
const placeTooltip = (node: HTMLElement, anchor: Anchor): void => {
  setOffset(node, 'top', anchor.top);
  setOffset(node, 'left', anchor.left);
  const rect = node.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return;
  let shiftX = 0;
  let shiftY = 0;
  if (rect.right > window.innerWidth - VIEWPORT_MARGIN_PX) shiftX = window.innerWidth - VIEWPORT_MARGIN_PX - rect.right;
  if (rect.left + shiftX < VIEWPORT_MARGIN_PX) shiftX = VIEWPORT_MARGIN_PX - rect.left;
  if (rect.bottom > window.innerHeight - VIEWPORT_MARGIN_PX) shiftY = window.innerHeight - VIEWPORT_MARGIN_PX - rect.bottom;
  if (rect.top + shiftY < VIEWPORT_MARGIN_PX) shiftY = VIEWPORT_MARGIN_PX - rect.top;
  if (shiftX !== 0) setOffset(node, 'left', anchor.left + shiftX);
  if (shiftY !== 0) setOffset(node, 'top', anchor.top + shiftY);
};

/** Si el tooltip no cabe en el lado pedido (barras pegadas al borde de la pantalla), usa el lado opuesto. */
const fittingPosition = (rect: DOMRect, position: TooltipPosition): TooltipPosition => {
  if (position === 'top' && rect.top < TOOLTIP_FLIP_SPACE_PX) return 'bottom';
  if (position === 'bottom' && window.innerHeight - rect.bottom < TOOLTIP_FLIP_SPACE_PX) return 'top';
  if (position === 'left' && rect.left < TOOLTIP_FLIP_SPACE_PX * 3) return 'right';
  if (position === 'right' && window.innerWidth - rect.right < TOOLTIP_FLIP_SPACE_PX * 3) return 'left';
  return position;
};

const anchorFor = (trigger: Element, requested: TooltipPosition): Anchor => {
  const rect = trigger.getBoundingClientRect();
  const host = trigger.closest('dialog') ?? document.body;
  const position = fittingPosition(rect, requested);
  switch (position) {
    case 'top':
      return { top: rect.top - TOOLTIP_GAP_PX, left: rect.left + rect.width / 2, position, host };
    case 'bottom':
      return { top: rect.bottom + TOOLTIP_GAP_PX, left: rect.left + rect.width / 2, position, host };
    case 'left':
      return { top: rect.top + rect.height / 2, left: rect.left - TOOLTIP_GAP_PX, position, host };
    case 'right':
      return { top: rect.top + rect.height / 2, left: rect.right + TOOLTIP_GAP_PX, position, host };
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
    <span className="contents" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} onClickCapture={hide}>
      {children}
      {anchor && !disabled
        ? createPortal(
            <div
              role="tooltip"
              ref={(node) => {
                // Posición calculada del disparador (valor dinámico): se asigna por CSSOM, no con atributo style.
                if (node) placeTooltip(node, anchor);
              }}
              className={`${TOOLTIP_BASE} ${TOOLTIP_POSITION[anchor.position]} ${className}`}
            >
              {content}
            </div>,
            anchor.host,
          )
        : null}
    </span>
  );
};
