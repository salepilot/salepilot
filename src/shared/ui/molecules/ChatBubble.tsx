import React from 'react';
import {
  CHAT_BUBBLE_SIZE,
  CHAT_BUBBLE_TAIL_BASE,
  CHAT_BUBBLE_TAIL_SIDE,
  CHAT_BUBBLE_TONE,
  type ChatBubbleSide,
  type ChatBubbleSize,
  type ChatBubbleTone,
} from './chatBubble.styles';

export interface ChatBubbleProps {
  /** `incoming` a la izquierda (la otra persona); `outgoing` a la derecha (quien usa esta pantalla o su equipo). */
  side: ChatBubbleSide;
  tone?: ChatBubbleTone;
  size?: ChatBubbleSize;
  /** Con cola en la esquina superior, como en WhatsApp. Se apaga en mensajes seguidos del mismo autor. */
  tail?: boolean;
  /** Nombre del autor, visible sobre la burbuja y usado como nombre accesible del mensaje. */
  author?: string;
  authorIcon?: React.ReactNode;
  /** Nombre accesible cuando no hay autor visible. */
  label?: string;
  /** Hora ya formateada. */
  time?: string;
  /** Estado de entrega (palomitas o reintento), junto a la hora. */
  status?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

/**
 * Burbuja de chat con el patrón de WhatsApp: cola, hora y estado al pie, color por tono.
 * Cada mensaje es un `article` nombrado por su autor. No conoce tipos de mensaje: el contenido es `children`.
 */
export const ChatBubble: React.FC<ChatBubbleProps> = ({
  side,
  tone = 'surface',
  size = 'page',
  tail = true,
  author,
  authorIcon,
  label,
  time,
  status,
  className = '',
  children,
}) => {
  const authorId = React.useId();
  const palette = CHAT_BUBBLE_TONE[tone];
  const isIncoming = side === 'incoming';
  const tailClasses = tail
    ? `${CHAT_BUBBLE_TAIL_BASE} ${CHAT_BUBBLE_TAIL_SIDE[side]} ${isIncoming ? palette.tailIncoming : palette.tailOutgoing}`
    : '';

  return (
    <article
      {...(author ? { 'aria-labelledby': authorId } : label ? { 'aria-label': label } : {})}
      className={`mb-2 flex w-full ${isIncoming ? 'justify-start' : 'justify-end'} ${className}`}
    >
      <div className={`flex min-w-0 flex-col ${CHAT_BUBBLE_SIZE[size]} ${isIncoming ? 'items-start' : 'items-end'}`}>
        {author && (
          <div id={authorId} className="mb-0.5 flex items-center gap-1 px-1 text-xs font-semibold text-[var(--color-text-muted)]">
            {authorIcon}
            <span>{author}</span>
          </div>
        )}
        <div className={`relative min-w-0 rounded-2xl px-3 py-2 text-sm shadow-sm ${palette.body} ${tailClasses}`}>
          {children}
          {(time || status) && (
            <div className={`mt-1 flex items-center justify-end gap-1.5 text-[11px] leading-none ${palette.meta}`}>
              {time && <span>{time}</span>}
              {status}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
