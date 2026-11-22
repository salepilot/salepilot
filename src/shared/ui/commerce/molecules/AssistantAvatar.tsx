import React from 'react';
import { Avatar } from '../../atoms/Avatar';
import { Icon } from '../../atoms/Icon';

type AssistantAvatarSize = 'sm' | 'md';
/** Color del fondo sobre el que se apoya el avatar: define el anillo de las marcas pequeñas. */
type AssistantAvatarOn = 'surface' | 'primary';

interface AssistantAvatarProps {
  /** Imagen que eligió el negocio (o su logo cuadrado). Sin imagen se muestra un icono de mensaje. */
  src?: string | null | undefined;
  alt?: string | undefined;
  size?: AssistantAvatarSize | undefined;
  on?: AssistantAvatarOn | undefined;
  /** Punto de «en línea». */
  presence?: boolean | undefined;
  className?: string | undefined;
}

const SIZE_CLASS: Record<AssistantAvatarSize, string> = { sm: 'size-8', md: 'size-10' };
const BADGE_SIZE_CLASS: Record<AssistantAvatarSize, string> = { sm: 'size-3.5', md: 'size-4' };
const BADGE_ICON_SIZE: Record<AssistantAvatarSize, number> = { sm: 9, md: 10 };
/** Icono de respaldo: 20 % más grande que el anterior (18 y 22 px). */
const FALLBACK_ICON_SIZE: Record<AssistantAvatarSize, number> = { sm: 22, md: 26 };
const RING_CLASS: Record<AssistantAvatarOn, string> = {
  surface: 'ring-[var(--color-surface)]',
  primary: 'ring-[var(--color-primary)]',
};

/**
 * Cara del asesor de compras: la imagen del negocio o, sin ella, un icono de mensaje. Siempre lleva la marca
 * de IA (destello) para que no se confunda con una persona; el punto verde indica que está disponible.
 * Es decorativa: el nombre del asesor se anuncia en el texto que la acompaña.
 */
export const AssistantAvatar: React.FC<AssistantAvatarProps> = ({
  src,
  alt,
  size = 'md',
  on = 'surface',
  presence = true,
  className = '',
}) => (
  <span aria-hidden="true" className={`relative inline-flex shrink-0 ${SIZE_CLASS[size]} ${className}`}>
    {src ? (
      <Avatar src={src} alt={alt ?? ''} size={size} imageFit="contain" className="bg-[var(--color-surface)]" />
    ) : (
      <span className="flex size-full items-center justify-center rounded-full border border-[var(--color-border)] bg-[var(--color-primary-light)] text-[var(--color-primary)]">
        <Icon name="MessageCircle" size={FALLBACK_ICON_SIZE[size]} />
      </span>
    )}
    <span
      className={`absolute -bottom-0.5 -left-0.5 flex items-center justify-center rounded-full bg-[var(--color-primary)] text-[var(--color-primary-contrast)] ring-2 ${RING_CLASS[on]} ${BADGE_SIZE_CLASS[size]}`}
    >
      <Icon name="Sparkles" size={BADGE_ICON_SIZE[size]} />
    </span>
    {presence && (
      <span
        className={`absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-[var(--color-success)] ring-2 ${RING_CLASS[on]}`}
      />
    )}
  </span>
);
