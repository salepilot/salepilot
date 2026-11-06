/**
 * Consentimiento de cookies (patrón T6, `docs/decisiones.md` 1F).
 * PROPUESTA (ajustable): versión, caducidad y categoría de las extensiones viven aquí, no dispersas en la UI.
 */

/** Clave de la única decisión que se guarda en el navegador: categorías, versión y fecha. Sin datos de personas. */
export const CONSENT_STORAGE_KEY = 'salepilot.consent.v1';

/** Se sube cuando cambia la política o las categorías: obliga a volver a preguntar. */
export const CONSENT_POLICY_VERSION = 1;

/** Meses de vigencia de la decisión antes de volver a preguntar. */
export const CONSENT_MAX_AGE_MONTHS = 12;

/** Categorías que la persona puede activar. «Necesarias» siempre está activa y no se guarda. */
export const CONSENT_OPTIONAL_CATEGORIES = ['preferences', 'analytics', 'marketing'] as const;

/** Categoría que habilita el contenido de terceros (apps de la tienda en iframe). */
export const EXTENSIONS_CONSENT_CATEGORY = 'marketing' as const;
