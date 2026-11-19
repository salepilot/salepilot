import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ChannelRecord, ChannelType, ChannelView, MetaChannelType } from './types.js';

/** PROPUESTA (ajustable): el `state` de la conexión vive 10 minutos y se usa una sola vez. */
export const CONNECT_SESSION_TTL_MINUTES = 10;
/** Margen para distinguir «venció» de «nunca existió»: Mongo conserva la sesión vencida una hora antes de borrarla. */
export const CONNECT_SESSION_KEEP_SECONDS = 3600;
export const CHANNEL_NAME_MIN = 2;
export const CHANNEL_NAME_MAX = 80;
export const WEBHOOK_BODY_LIMIT_BYTES = 1_048_576;

/** PROPUESTA (ajustable): permisos mínimos por canal. Validar contra la app de Meta de prueba (decisión 16). */
export const META_SCOPES: Readonly<Record<MetaChannelType, readonly string[]>> = {
  whatsapp: ['whatsapp_business_management', 'whatsapp_business_messaging'],
  messenger: ['pages_show_list', 'pages_messaging', 'pages_manage_metadata'],
  instagram: ['instagram_basic', 'instagram_manage_messages', 'pages_show_list', 'pages_manage_metadata'],
};

export const isMetaChannel = (type: ChannelType): type is MetaChannelType => type !== 'webchat';

/** Tipo de canal que corresponde al campo `object` de un evento de Meta. */
export const channelTypeOfObject = (object: string): MetaChannelType | null => {
  switch (object) {
    case 'whatsapp_business_account':
      return 'whatsapp';
    case 'page':
      return 'messenger';
    case 'instagram':
      return 'instagram';
    default:
      return null;
  }
};

/** Estado de entrega de WhatsApp, de menor a mayor avance. `failed` puede llegar en cualquier momento. */
export const DELIVERY_RANK = { pending: 0, sent: 1, delivered: 2, read: 3 } as const;

/**
 * PROPUESTA (ajustable): códigos de error de Meta convertidos a un código estable del panel. Lo demás es `provider_error`.
 * 131047 = pasaron más de 24 h; 131026 = el número no puede recibir el mensaje; 131051 = tipo de mensaje no admitido.
 */
export const failureCodeOfMeta = (metaCode: number | null): string => {
  if (metaCode === null) return 'provider_error';
  if (metaCode === 131047 || metaCode === 131053) return 'outside_window';
  if (metaCode === 131026 || metaCode === 131021) return 'undeliverable';
  if (metaCode === 131051) return 'unsupported_type';
  if (isTokenExpired(metaCode)) return 'token_expired';
  if (isPermissionRevoked(metaCode)) return 'permission_revoked';
  return 'provider_error';
};

/** 190 = el token venció o se invalidó. */
export const isTokenExpired = (metaCode: number | null): boolean => metaCode === 190;
/** 10 y 200–299 = falta un permiso o se revocó. */
export const isPermissionRevoked = (metaCode: number | null): boolean =>
  metaCode !== null && (metaCode === 10 || (metaCode >= 200 && metaCode <= 299));

/**
 * Firma de un evento: `sha256=` + HMAC-SHA256 del cuerpo crudo con el App Secret. La comparación es en tiempo constante
 * y rechaza cualquier encabezado que no tenga el formato exacto.
 */
export const signMetaBody = (appSecret: string, rawBody: Uint8Array): string =>
  `sha256=${createHmac('sha256', appSecret).update(rawBody).digest('hex')}`;

export const verifyMetaSignature = (appSecret: string, rawBody: Uint8Array, header: string | undefined): boolean => {
  if (header === undefined || !/^sha256=[0-9a-f]{64}$/.test(header)) return false;
  const expected = Buffer.from(signMetaBody(appSecret, rawBody));
  const received = Buffer.from(header);
  return expected.length === received.length && timingSafeEqual(expected, received);
};

/** Comparación en tiempo constante de dos textos (el token de verificación del webhook). */
export const safeEqualText = (a: string, b: string): boolean => {
  const left = createHmac('sha256', 'cmp').update(a).digest();
  const right = createHmac('sha256', 'cmp').update(b).digest();
  return timingSafeEqual(left, right);
};

/** Vista pública del canal: sin token, sin identificadores del proveedor, sin quién lo conectó. */
export const toChannelView = (record: ChannelRecord): ChannelView => ({
  id: record.id,
  name: record.name,
  type: record.type,
  status: record.status,
  phoneNumber: record.phoneNumber,
  accountLabel: record.accountLabel,
  statusReason: record.statusReason,
  lastSyncAt: record.lastSyncAt ? record.lastSyncAt.toISOString() : null,
});

/** Teléfono de WhatsApp (solo dígitos, como lo manda Meta) en formato E.164. */
export const e164Of = (digits: string): string => `+${digits.replace(/\D/g, '')}`;

/** PROPUESTA (ajustable): dominios desde los que Meta entrega archivos y fotos de perfil. Cualquier otro host se rechaza (SSRF). */
const TRUSTED_MEDIA_SUFFIXES: readonly string[] = ['.fbsbx.com', '.fbcdn.net', '.facebook.com', '.cdninstagram.com', '.whatsapp.net'];

/**
 * Una dirección de archivo que Meta entrega solo se visita si es `https` y de un dominio de Meta (o del host de la Graph API
 * configurada, que en pruebas es local). El token del canal solo se envía a esos mismos hosts.
 */
export const isTrustedMediaUrl = (candidate: string, graphUrl: string): boolean => {
  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return false;
  }
  if (url.username !== '' || url.password !== '') return false;
  try {
    if (url.origin === new URL(graphUrl).origin) return true;
  } catch {
    return false;
  }
  return url.protocol === 'https:' && TRUSTED_MEDIA_SUFFIXES.some((suffix) => url.hostname.endsWith(suffix));
};

export const PROFILE_NAME_MAX = 80;

/** Nombre del perfil de Meta limpio para guardarlo como nombre del contacto; `null` si no sirve. */
export const cleanProfileName = (raw: string | null | undefined): string | null => {
  if (raw === null || raw === undefined) return null;
  const clean = raw.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, PROFILE_NAME_MAX).trim();
  return clean === '' ? null : clean;
};

/** Identificador de la persona en Messenger o Instagram, guardado como «teléfono» del contacto con un prefijo que lo distingue. */
export const scopedContactKey = (type: 'messenger' | 'instagram', scopedId: string): string => `${type === 'instagram' ? 'ig' : 'fb'}:${scopedId}`;
