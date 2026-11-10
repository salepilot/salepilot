import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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
  maxHeight: number;
  spot: { top: number; left: number; width: number; height: number } | null;
}

const SPOT_PADDING_PX = 6;
const GAP_PX = 12;
const MARGIN_PX = 16;
const MAX_WIDTH_PX = 352;
const MIN_WIDTH_PX = 200;
const MIN_MAX_HEIGHT_PX = 160;
const ESTIMATED_HEIGHT_PX = 220;

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), Math.max(min, max));

/** Controles que participan en la tabulación de la tarjeta (para que Tab no salga a la página oscurecida). */
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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

const computePlacement = (target: string, cardHeight: number): Placement => {
  const width = clamp(window.innerWidth - MARGIN_PX * 2, MIN_WIDTH_PX, MAX_WIDTH_PX);
  const maxHeight = Math.max(MIN_MAX_HEIGHT_PX, window.innerHeight - MARGIN_PX * 2);
  const height = Math.min(cardHeight, maxHeight);
  const topInViewport = (value: number): number => clamp(value, MARGIN_PX, window.innerHeight - height - MARGIN_PX);
  const element = findTarget(target);
  if (!element) {
    return {
      top: topInViewport((window.innerHeight - height) / 2),
      left: Math.max(MARGIN_PX, (window.innerWidth - width) / 2),
      width,
      maxHeight,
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
  const above = spot.top - GAP_PX - height;
  const spaceBelow = window.innerHeight - MARGIN_PX - below;
  const spaceAbove = spot.top - GAP_PX - MARGIN_PX;
  // Si el destino es muy alto, se elige el lado con más espacio y se pega al borde para no taparlo.
  const top = spaceBelow >= spaceAbove ? topInViewport(below) : topInViewport(above);
  const left = clamp(rect.left, MARGIN_PX, window.innerWidth - width - MARGIN_PX);
  return { top, left, width, maxHeight, spot };
};

/**
 * Patrón P11: recorrido de ayuda del editor: un paso a la vez, anclado al control que explica. No bloquea la página
 * (no es un diálogo modal): se puede omitir en cualquier paso, se cierra con Esc y se reinicia desde «Ayuda».
 * La tarjeta se mide y se acota al viewport para que el texto ampliado no deje los controles fuera de pantalla.
 */
export const EditorTour: React.FC<EditorTourProps> = ({ steps: allSteps, labels, onFinish, onSkip }) => {
  // Los pasos opcionales sin destino se omiten al abrir, para no mostrar una tarjeta sin nada que señalar.
  const [steps] = useState(() => allSteps.filter((item) => !item.optional || hasTarget(item.target)));
  const [index, setIndex] = useState(0);
  const [, setTick] = useState(0);
  const [cardHeight, setCardHeight] = useState(ESTIMATED_HEIGHT_PX);
  const cardRef = useRef<HTMLDivElement>(null);
  const step = steps[index];
  const isLast = index === steps.length - 1;
  // La posición se calcula al dibujar; el seguidor de layout la actualiza al desplazar, redimensionar o cambiar el DOM.
  const placement = step ? computePlacement(step.target, cardHeight) : null;

  // La altura real de la tarjeta manda: con texto ampliado la estimación fija nunca acierta.
  useLayoutEffect(() => {
    const element = cardRef.current;
    if (!element) return undefined;
    const measure = () => {
      const measured = element.getBoundingClientRect().height;
      if (measured <= 0) return;
      setCardHeight((previous) => (Math.abs(previous - measured) > 0.5 ? measured : previous));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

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

  // Si el layout cambia (se abre una tarea, se cierra la banda de ideas), la mira no puede quedarse en el sitio viejo.
  useEffect(() => {
    if (!step) return undefined;
    let frame = 0;
    let previousKey = '';
    let advanced = false;
    let missing = false;
    const follow = () => {
      const element = findTarget(step.target);
      if (!element) {
        // Solo se reacciona si el destino salió del DOM; si existe pero no se puede medir, se muestra centrado.
        if (!hasTarget(step.target)) {
          // Un paso opcional deja de tener sentido con su destino ausente: se pasa al siguiente, una sola vez.
          if (step.optional && !advanced) {
            advanced = true;
            if (isLast) onFinish();
            else setIndex(index + 1);
          }
          // Un paso obligatorio sin destino cae a la tarjeta centrada: nunca deja una mira sobre otra cosa.
          if (!step.optional && !missing) {
            missing = true;
            setTick((value) => value + 1);
          }
        }
        frame = requestAnimationFrame(follow);
        return;
      }
      const rect = element.getBoundingClientRect();
      const key = `${Math.round(rect.top)}:${Math.round(rect.left)}:${Math.round(rect.width)}:${Math.round(rect.height)}`;
      if (key !== previousKey) {
        previousKey = key;
        setTick((value) => value + 1);
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [step, index, isLast, onFinish]);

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

  const goNext = () => {
    if (isLast) onFinish();
    else setIndex(index + 1);
  };
  const goPrevious = () => {
    if (index > 0) setIndex(index - 1);
  };
  // Flechas para avanzar/retroceder y Tab contenido en la tarjeta: el foco no se pierde en la página de fondo.
  const handleCardKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      goNext();
      return;
    }
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      goPrevious();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusables = Array.from(cardRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR) ?? []);
    if (focusables.length === 0) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    } else if (event.shiftKey && (active === first || active === cardRef.current)) {
      event.preventDefault();
      last.focus();
    }
  };

  if (!step || !placement) return null;

  const titleId = `editor-tour-title-${step.id}`;
  const bodyId = `editor-tour-body-${step.id}`;

  return (
    <div className='pointer-events-none fixed inset-0 z-[var(--z-dialog)]'>
      {placement.spot ? (
        <div
          aria-hidden='true'
          data-tour-spotlight='true'
          className='fixed rounded-xl border-2 border-[var(--color-primary)] shadow-[0_0_0_9999px_var(--color-scrim)] transition-all motion-reduce:transition-none'
          style={{ top: placement.spot.top, left: placement.spot.left, width: placement.spot.width, height: placement.spot.height }}
        />
      ) : (
        <div aria-hidden='true' className='fixed inset-0 bg-[var(--color-scrim)]' />
      )}
      <div
        ref={cardRef}
        role='dialog'
        aria-modal='false'
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        aria-keyshortcuts='ArrowLeft ArrowRight'
        tabIndex={-1}
        onKeyDown={handleCardKeyDown}
        className='pointer-events-auto fixed flex flex-col gap-3 overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 text-[var(--color-text)] shadow-2xl outline-none dark:border-[var(--color-border-strong)]'
        style={{ top: placement.top, left: placement.left, width: placement.width, maxHeight: placement.maxHeight }}
      >
        <div className='min-h-0 space-y-1 overflow-y-auto'>
          <div className='flex items-center justify-between gap-2'>
            <p className='text-xs font-semibold text-[var(--color-text-muted)]'>
              {labels.progress(index + 1, steps.length)}
            </p>
            <ol aria-hidden='true' className='flex shrink-0 items-center gap-1'>
              {steps.map((item, position) => (
                <li
                  key={item.id}
                  className={`h-1.5 rounded-full transition-all motion-reduce:transition-none ${
                    position === index ? 'w-4 bg-[var(--color-primary)]' : 'w-1.5 bg-[var(--color-border)]'
                  }`}
                />
              ))}
            </ol>
          </div>
          <h2 id={titleId} className='text-base font-bold'>
            {step.title}
          </h2>
          <p id={bodyId} className='text-sm text-[var(--color-text-muted)]'>
            {step.body}
          </p>
        </div>
        <div className='flex shrink-0 flex-wrap items-center justify-between gap-2'>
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
