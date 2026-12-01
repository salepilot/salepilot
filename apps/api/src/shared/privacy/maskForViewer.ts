/** Rutas del panel cuyas respuestas llevan datos de contacto de clientes. */
const CONTACT_DATA_PATHS = /^\/api\/v1\/(?:contacts|orders|conversations|callbacks|bookings|crm)(?:[/?]|$)/;

const maskPhone = (phone: string): string => (phone.length <= 4 ? '••••' : `${'•'.repeat(phone.length - 4)}${phone.slice(-4)}`);

const maskEmail = (email: string): string => {
  const at = email.indexOf('@');
  return at <= 0 ? '••••' : `${email.slice(0, 1)}•••${email.slice(at)}`;
};

const MASKS: Readonly<Record<string, (value: string) => string>> = { phone: maskPhone, contactPhone: maskPhone, email: maskEmail };

const maskDeep = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(maskDeep);
  if (typeof value !== 'object' || value === null || value instanceof Date) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, entry]) => {
      const mask = Object.hasOwn(MASKS, key) ? MASKS[key] : undefined;
      return [key, mask && typeof entry === 'string' && entry !== '' ? mask(entry) : maskDeep(entry)];
    }),
  );
};

/**
 * El rol de solo lectura no ve teléfonos ni correos de clientes (`docs/contrato-insumos.md`, Ley 1581): el servidor los
 * enmascara, no solo la interfaz.
 */
export const maskForViewer = (role: string | undefined, url: string, payload: unknown): unknown =>
  role === 'viewer' && CONTACT_DATA_PATHS.test(url) ? maskDeep(payload) : payload;
