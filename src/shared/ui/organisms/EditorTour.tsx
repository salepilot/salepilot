import React, { useEffect, useRef, useState } from 'react';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

/** Atributo con el que un control se anuncia como destino de un paso del recorrido. */
const TOUR_TARGET_ATTR = 'data-tour';

export interface EditorTourStep {
  id: string;
  /** Valor de data-tour del control que se resalta. Si no está visible, el paso se muestra centrado. */
  target: string;
  /** Textos ya resueltos por quien usa el componente. */
  title: string;
  body: string;
  /** Si su destino no está en pantalla (p. ej. la banda de ideas ya descartada), el paso se omite. */
  optional?: boolean;
}

export interface EditorTourLabels {
  progress: (current: number, total: number) => string;
  skip: string;
  previous: string;
  next: string;
  finish: string;
}

export interface EditorTourProps {
  steps: readonly EditorTourStep[];
  labels: EditorTourLabels;
  /** Se llama al llegar al último paso. */
  onFinish: () => void;
  /** Se llama al omitir o cerrar con Esc. */
  onSkip: () => void;
}

interface Placement {
  top: number;
  left: number;
  width: number;
  spot: { top: number; left: number; width: number; height: number } | null;
}

const SPOT_PADDING_PX = 6;
const GAP_PX = 12;
const MARGIN_PX = 16;
const MAX_WIDTH_PX = 352;
const ESTIMATED_HEIGHT_PX = 220;

/** El destino está en la página (aunque no se pueda medir, p. ej. en pruebas sin diseño). */
const hasTarget = (target: string): boolean => document.querySelector(`[${TOUR_TARGET_ATTR}="${target}"]`) !== null;

const findTarget = (target: string): HTMLElement | null => {
  const candidates = document.querySelectorAll<HTMLElement>(`[${TOUR_TARGET_ATTR}='${target}']`);
  for (const element of candidates) {
    const rect = element.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) return element;
  }
  return null;
};

const computePlacement = (target: string): Placement => {
  const width = Math.min(MAX_WIDTH_PX, window.innerWidth - MARGIN_PX * 2);
  const element = findTarget(target);
  if (!element) {
    return {
      top: Math.max(MARGIN_PX, (window.innerHeight - ESTIMATED_HEIGHT_PX) / 2),
      left: (window.innerWidth - width) / 2,
      width,
      spot: null,
    };
  }
  const rect = element.getBoundingClientRect();
  const spot = {
    top: rect.top - SPOT_PADDING_PX,
    left: rect.left - SPOT_PADDING_PX,
    width: rect.width + SPOT_PADDING_PX * 2,
    height: rect.height + SPOT_PADDING_PX * 2,
  };
  const below = spot.top + spot.height + GAP_PX;
  const fitsBelow = below + ESTIMATED_HEIGHT_PX <= window.innerHeight - MARGIN_PX;
  const top = fitsBelow ? below : Math.max(MARGIN_PX, spot.top - GAP_PX - ESTIMATED_HEIGHT_PX);
  const left = Math.min(Math.max(MARGIN_PX, rect.left), window.innerWidth - width - MARGIN_PX);
  return { top, left, width, spot };
};

/**
 * Patrón P11: recorrido de ayuda del editor: un paso a la vez, anclado al control que explica. No bloquea la página
 * (no es un diálogo modal): se puede omitir en cualquier paso, se cierra con Esc y se reinicia desde «Ayuda».
 */
export const EditorTour: React.FC<EditorTourProps> = ({ steps: allSteps, labels, onFinish, onSkip }) => {
  // Los pasos opcionales sin destino se omiten al abrir, para no mostrar una tarjeta sin nada que señalar.
  const [steps] = useState(() => allSteps.filter((item) => !item.optional || hasTarget(item.target)));
  const [index, setIndex] = useState(0);
  const [, setTick] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const step = steps[index];
  const isLast = index === steps.length - 1;
  // La posición se calcula al dibujar; al cambiar el tamaño o desplazar se vuelve a dibujar.
  const placement = step ? computePlacement(step.target) : null;

  useEffect(() => {
    const redraw = () => setTick((value) => value + 1);
    window.addEventListener('resize', redraw);
    window.addEventListener('scroll', redraw, true);
    return () => {
      window.removeEventListener('resize', redraw);
      window.removeEventListener('scroll', redraw, true);
    };
  }, []);

  useEffect(() => {
    if (step) findTarget(step.target)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [step]);

  // El foco pasa a la tarjeta en cada paso para que el lector de pantalla lea el título y el cuerpo.
  useEffect(() => {
    cardRef.current?.focus();
  }, [index]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onSkip();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onSkip]);

  if (!step || !placement) return null;

  const titleId = `editor-tour-title-${step.id}`;
  const bodyId = `editor-tour-body-${step.id}`;

  return (
    <div className='pointer-events-none fixed inset-0 z-[var(--z-dialog)]'>
      {placement.spot ? (
        <div
          aria-hidden='true'
          className='fixed rounded-xl border-2 border-[var(--color-primary)] shadow-[0_0_0_9999px_rgb(0_0_0/0.45)] transition-all motion-reduce:transition-none'
          style={{ top: placement.spot.top, left: placement.spot.left, width: placement.spot.width, height: placement.spot.height }}
        />
      ) : (
        <div aria-hidden='true' className='fixed inset-0 bg-black/45' />
      )}
      <div
        ref={cardRef}
        role='dialog'
        aria-modal='false'
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        tabIndex={-1}
        className='pointer-events-auto fixed space-y-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-[var(--color-text)] shadow-2xl outline-none'
        style={{ top: placement.top, left: placement.left, width: placement.width }}
      >
        <div className='space-y-1'>
          <p className='text-xs font-semibold text-[var(--color-text-muted)]'>
            {labels.progress(index + 1, steps.length)}
          </p>
          <h2 id={titleId} className='text-base font-bold'>
            {step.title}
          </h2>
          <p id={bodyId} className='text-sm text-[var(--color-text-muted)]'>
            {step.body}
          </p>
        </div>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <Button type='button' size='sm' variant='ghost' onClick={onSkip}>
            <Icon name='X' size={14} />
            <span>{labels.skip}</span>
          </Button>
          <div className='flex gap-2'>
            {index > 0 && (
              <Button type='button' size='sm' variant='outline' onClick={() => setIndex(index - 1)}>
                <Icon name='ChevronLeft' size={14} />
                <span>{labels.previous}</span>
              </Button>
            )}
            <Button type='button' size='sm' variant='primary' onClick={() => (isLast ? onFinish() : setIndex(index + 1))}>
              <Icon name={isLast ? 'Check' : 'ChevronRight'} size={14} />
              <span>{isLast ? labels.finish : labels.next}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
