import React from 'react';

interface ChatTypingIndicatorProps {
  /** Texto para lectores de pantalla, por ejemplo «El asesor está escribiendo». */
  label: string;
}

const DOT_CLASS = 'size-2 rounded-full bg-[var(--color-text-muted)] motion-safe:animate-bounce';

/** Tres puntos dentro de una burbuja entrante. Sin animación con «reducir movimiento». */
export const ChatTypingIndicator: React.FC<ChatTypingIndicatorProps> = ({ label }) => (
  <div role="status" className="mb-2 flex w-full justify-start">
    <div className="flex items-center gap-1 rounded-2xl rounded-tl-none bg-[var(--color-surface)] px-4 py-3 shadow-sm">
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className={DOT_CLASS} />
      <span aria-hidden="true" className={`${DOT_CLASS} motion-safe:[animation-delay:150ms]`} />
      <span aria-hidden="true" className={`${DOT_CLASS} motion-safe:[animation-delay:300ms]`} />
    </div>
  </div>
);
