import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import type { CarrierProvider, IntegrationFeature, IntegrationKind, IntegrationProvider, InvoiceProvider } from './types.js';

export const CARRIERS: readonly CarrierProvider[] = ['servientrega', 'coordinadora', 'interrapidisimo'];
export const INVOICERS: readonly InvoiceProvider[] = ['siigo', 'alegra'];

export const isCarrier = (provider: IntegrationProvider): provider is CarrierProvider => CARRIERS.some((carrier) => carrier === provider);
export const isInvoicer = (provider: IntegrationProvider): provider is InvoiceProvider => INVOICERS.some((invoicer) => invoicer === provider);

export const kindOf = (provider: IntegrationProvider): IntegrationKind => {
  if (isCarrier(provider)) return 'shipping';
  if (isInvoicer(provider)) return 'invoicing';
  if (provider === 'custom_webhook') return 'webhook';
  return provider === 'meta_catalog' || provider === 'google_merchant' ? 'catalog' : 'store';
};

/** Función del plan que exige cada proveedor; Shopify y WooCommerce no tienen función propia (solo el cupo `connectors`). */
export const featureOf = (provider: IntegrationProvider): IntegrationFeature | null => {
  switch (kindOf(provider)) {
    case 'shipping':
      return 'integrations.shipping';
    case 'invoicing':
      return 'integrations.invoicing';
    case 'webhook':
      return 'connectors.custom_webhook';
    case 'catalog':
      return provider === 'meta_catalog' ? 'integrations.catalog.meta' : 'integrations.catalog.google';
    default:
      return null;
  }
};

/** PROPUESTA (ajustable): se muestran a lo sumo estas integraciones por página. */
export const INTEGRATIONS_PAGE_MAX = 100;

/** Nombre estable del campo cifrado: lleva el id de la integración para que un valor no se pueda copiar a otra. */
export const secretField = (integrationId: string, name: string): string => `integration.${integrationId}.${name}`;

// ---- Direcciones de webhooks propios (protección contra SSRF) ----

/** PROPUESTA (ajustable): un webhook propio tiene que responder en este tiempo, con un reintento. */
export const WEBHOOK_TIMEOUT_MS = 8000;

const FORBIDDEN_SUFFIXES: readonly string[] = ['.local', '.internal', '.localhost', '.lan', '.home', '.corp', '.intranet'];

/**
 * Forma segura de la dirección, antes de resolver nada: `https`, sin usuario ni clave, con nombre de dominio (nunca una IP) y sin nombres de
 * red interna. Que el nombre resuelva a direcciones públicas se comprueba aparte (`isPublicIp`) al crear y en cada envío.
 */
export const isSafeWebhookUrlShape = (raw: string): boolean => {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username !== '' || url.password !== '' || url.hash !== '') return false;
  const host = url.hostname.toLowerCase();
  if (host === '' || isIP(host.replace(/^\[|\]$/g, '')) !== 0 || !host.includes('.')) return false;
  return host !== 'localhost' && !FORBIDDEN_SUFFIXES.some((suffix) => host.endsWith(suffix));
};

const parseV4 = (ip: string): number[] | null => {
  const parts = ip.split('.').map(Number);
  return parts.length === 4 && parts.every((part) => Number.isInteger(part) && part >= 0 && part <= 255) ? parts : null;
};

const isPublicV4 = (parts: number[]): boolean => {
  const [a = 0, b = 0, c = 0] = parts;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false; // esta red, privada, loopback, multicast y reservadas
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
  if (a === 169 && b === 254) return false; // enlace local y metadatos de la nube
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a === 198 && b === 51 && c === 100) return false;
  if (a === 203 && b === 0 && c === 113) return false;
  return true;
};

/** ¿Es una dirección IP pública y enrutable? Todo lo local, privado, de enlace local, reservado o ambiguo se rechaza (opción segura). */
export const isPublicIp = (raw: string): boolean => {
  const ip = raw.toLowerCase().replace(/^\[|\]$/g, '');
  const kind = isIP(ip);
  if (kind === 4) {
    const parts = parseV4(ip);
    return parts !== null && isPublicV4(parts);
  }
  if (kind !== 6) return false;
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(ip);
  if (mapped?.[1] !== undefined) {
    const parts = parseV4(mapped[1]);
    return parts !== null && isPublicV4(parts);
  }
  if (ip === '::' || ip === '::1' || ip.startsWith('::ffff:')) return false;
  const first = parseInt(ip.split(':')[0] || '0', 16);
  if ((first & 0xfe00) === 0xfc00) return false; // únicas locales (fc00::/7)
  if ((first & 0xffc0) === 0xfe80) return false; // enlace local
  if ((first & 0xff00) === 0xff00) return false; // multicast
  if (ip.startsWith('64:ff9b:') || ip.startsWith('2001:db8') || ip.startsWith('100:')) return false;
  return true;
};

/** Firma del envío: HMAC-SHA256 de `{marca de tiempo}.{cuerpo}` con el secreto del negocio, en hexadecimal. */
export const signWebhookBody = (secret: string, timestamp: string, body: string): string =>
  `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
