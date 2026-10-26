/**
 * Configuración de Pagos y Pasarelas Alojadas (Hosted Redirect)
 * El front NUNCA captura datos de tarjeta ni PII bancaria.
 * Todas las transacciones se realizan mediante checkout alojado por la pasarela de pagos.
 */

export const ALLOWED_CHECKOUT_DOMAINS = [
  'pasarela.ejemplo.co',
  'checkout.wompi.co',
  'billing.modasmedellin.co',
  'checkout.stripe.com',
  'pay.mercadopago.com.co',
] as const;

/**
 * Valida de forma estricta que la URL de redirección pertenezca a un dominio permitido
 * para prevenir ataques de Open Redirect.
 */
export function isAllowedCheckoutUrl(urlStr: string): boolean {
  if (!urlStr || typeof urlStr !== 'string') return false;
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase();
    return ALLOWED_CHECKOUT_DOMAINS.some(
      (allowed) => hostname === allowed || hostname.endsWith(`.${allowed}`)
    );
  } catch {
    return false;
  }
}
