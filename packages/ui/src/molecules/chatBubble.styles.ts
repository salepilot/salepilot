/** Tono de la burbuja: relleno, texto, color de la cola y color de la hora. Solo tokens del sistema. */
export type ChatBubbleTone = 'surface' | 'brand' | 'info';
export type ChatBubbleSide = 'incoming' | 'outgoing';
/** `page`: hilo a ancho de página; `compact`: panel o hoja angosta. */
export type ChatBubbleSize = 'page' | 'compact';

export const CHAT_BUBBLE_TONE: Record<
  ChatBubbleTone,
  { body: string; meta: string; tailIncoming: string; tailOutgoing: string }
> = {
  surface: {
    body: 'bg-[var(--color-surface)] text-[var(--color-text)]',
    meta: 'text-[var(--color-text-muted)]',
    tailIncoming: 'before:border-t-[var(--color-surface)] before:border-r-[var(--color-surface)]',
    tailOutgoing: 'before:border-t-[var(--color-surface)] before:border-l-[var(--color-surface)]',
  },
  brand: {
    body: 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]',
    meta: 'text-[var(--color-primary-contrast)]',
    tailIncoming: 'before:border-t-[var(--color-primary)] before:border-r-[var(--color-primary)]',
    tailOutgoing: 'before:border-t-[var(--color-primary)] before:border-l-[var(--color-primary)]',
  },
  info: {
    body: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]',
    meta: 'text-[var(--color-info-text)]',
    tailIncoming: 'before:border-t-[var(--color-info-bg)] before:border-r-[var(--color-info-bg)]',
    tailOutgoing: 'before:border-t-[var(--color-info-bg)] before:border-l-[var(--color-info-bg)]',
  },
};

export const CHAT_BUBBLE_SIZE: Record<ChatBubbleSize, string> = {
  page: 'max-w-[85%] lg:max-w-[70%]',
  compact: 'max-w-[88%]',
};

/** Triángulo de la cola: un cuadro de 0 px con dos bordes de color pegado a la esquina superior. */
export const CHAT_BUBBLE_TAIL_BASE =
  "before:absolute before:top-0 before:size-0 before:border-[6px] before:border-transparent before:content-['']";

export const CHAT_BUBBLE_TAIL_SIDE: Record<ChatBubbleSide, string> = {
  incoming: 'rounded-tl-none before:-left-[6px]',
  outgoing: 'rounded-tr-none before:-right-[6px]',
};
