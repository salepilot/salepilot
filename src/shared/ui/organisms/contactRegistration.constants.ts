import type { TranslationKey } from '@/shared/i18n';

/** Canales de origen que se pueden asignar al registrar un contacto desde el panel. */
export const CONTACT_REGISTRATION_CHANNELS = ['whatsapp', 'instagram', 'messenger', 'webchat'] as const;
export type ContactRegistrationChannel = (typeof CONTACT_REGISTRATION_CHANNELS)[number];

export const CONTACT_REGISTRATION_CHANNEL_LABEL: Record<ContactRegistrationChannel, TranslationKey> = {
  whatsapp: 'contacts.channel.whatsapp',
  instagram: 'contacts.channel.instagram',
  messenger: 'contacts.channel.messenger',
  webchat: 'contacts.channel.webchat',
};

/** Teléfono con o sin «+», solo dígitos (7 a 15) una vez quitados espacios y guiones. */
export const CONTACT_PHONE_PATTERN = /^\+?\d{7,15}$/;
export const CONTACT_NAME_MIN_LENGTH = 2;
/** Código HTTP de un teléfono ya registrado. */
export const CONTACT_DUPLICATE_STATUS = 409;

export const CONTACT_REGISTRATION_DEFAULTS = { name: '', phone: '', email: '', channel: 'whatsapp' } as const;

/** Datos validados que entrega el formulario al registrar un contacto. */
export interface ContactRegistrationData {
  name: string;
  phone: string;
  /** Solo viene cuando se escribió un correo. */
  email?: string;
  channel: ContactRegistrationChannel;
}
