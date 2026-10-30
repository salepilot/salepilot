import type { TranslationKey } from '@/shared/i18n/types';
import { panelPath } from '@/shared/navigation';

/** Límites del contrato (api/openapi.yaml: PATCH /contacts/{id}). */
export const MAX_TAGS = 20;
export const MAX_TAG_LENGTH = 30;
export const MAX_NOTES_LENGTH = 2000;
export const CONTACTS_PAGE_SIZE = 20;

/** Parámetros de URL de la lista (identificadores, no texto visible). */
export const CONTACT_PARAMS = { query: 'q', view: 'view' } as const;

export const CONTACT_VIEWS = ['table', 'cards'] as const;
export type ContactView = (typeof CONTACT_VIEWS)[number];

export const parseContactView = (value: string | null | undefined): ContactView =>
  CONTACT_VIEWS.find((view) => view === value) ?? 'table';

/** Espera antes de consultar al servidor mientras se escribe. */
export const SEARCH_DEBOUNCE_MS = 300;

/** Ventana para deshacer el borrado de una etiqueta. */
export const TAG_UNDO_MS = 5000;

/** Tiempo que permanece visible la confirmación de notas guardadas. */
export const NOTES_SUCCESS_MS = 4000;

/** Mensaje técnico interno (la UI usa el catálogo i18n). */
export const EMPTY_CONTACT_ERROR = 'Respuesta vacía del servidor (contactos)';

/** Canales que se pueden asignar al crear un contacto desde el panel. */
export const CONTACT_CHANNELS = ['whatsapp', 'instagram', 'messenger', 'webchat'] as const;
export type ContactChannel = (typeof CONTACT_CHANNELS)[number];

/** Nombres técnicos de los campos del alta (no son texto visible). */
export const CONTACT_FORM_FIELDS = {
  name: 'name',
  phone: 'phone',
  email: 'email',
  channel: 'channel',
} as const;

/** Claves de traducción de los canales conocidos; un canal nuevo del servidor se muestra tal cual. */
export const CONTACT_CHANNEL_LABEL: Record<string, TranslationKey> = {
  whatsapp: 'contacts.channel.whatsapp',
  instagram: 'contacts.channel.instagram',
  messenger: 'contacts.channel.messenger',
  webchat: 'contacts.channel.webchat',
};

/** Rutas internas de Contactos (identificadores, no texto visible). */
export const CONTACTS_PATH = panelPath.contacts();
export const contactDetailPath = (id: string): string => panelPath.contact(id);
