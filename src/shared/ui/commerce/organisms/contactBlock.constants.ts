import type { IconName } from '../../atoms/Icon';

/** Icono de cada dato de contacto (identificadores de estilo, no texto). */
export const CONTACT_ICONS = {
  phone: 'Phone',
  email: 'Mail',
  address: 'MapPin',
} as const satisfies Record<string, IconName>;
