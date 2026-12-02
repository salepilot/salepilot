import React from 'react';

export interface ChatSurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Puntos tenues sobre el tono liso. `false` deja solo el tono (estilo clásico). */
  pattern?: boolean;
}

const SURFACE_PLAIN = 'bg-[var(--color-surface-subtle)]';
const SURFACE_PATTERN = `${SURFACE_PLAIN} bg-[radial-gradient(color-mix(in_srgb,var(--color-border)_55%,transparent)_1px,transparent_1px)] bg-[length:18px_18px]`;
const CHAT_SURFACE_DISPLAY_NAME = 'ChatSurface';

/** Fondo del hilo: tono suave, con puntos tenues si `pattern`. Solo tokens (claro y oscuro). */
export const ChatSurface = React.forwardRef<HTMLDivElement, ChatSurfaceProps>(
  ({ className = '', pattern = true, ...props }, ref) => (
    <div ref={ref} className={`${pattern ? SURFACE_PATTERN : SURFACE_PLAIN} ${className}`} {...props} />
  ),
);
ChatSurface.displayName = CHAT_SURFACE_DISPLAY_NAME;
