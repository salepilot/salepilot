/** Mensaje de desarrollo cuando la API responde sin cuerpo (no se muestra al público). */
export const EMPTY_RESPONSE_ERROR = 'empty_store_settings';

/** Id del texto que explica por qué no se puede publicar (para aria-describedby). */
export const PUBLISH_BLOCKED_ID = 'publish-blocked';

/** Límites de la copia del RUT; el servidor vuelve a validarlos. */
export const RUT_MAX_BYTES = 512 * 1024;
export const RUT_ACCEPTED_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;
export const RUT_ACCEPT_ATTRIBUTE = RUT_ACCEPTED_TYPES.join(',');
export const RUT_INPUT_ID = 'rut-file-input';
export const RUT_FORM_FIELD = 'file';

/** Regímenes tributarios que acepta el contrato, con la clave del texto visible. */
export const TAX_REGIME_OPTIONS = [
  { value: 'no_responsible_iva', labelKey: 'storeSettings.form.taxRegimeNoResponsible' },
  { value: 'responsible_iva', labelKey: 'storeSettings.form.taxRegimeResponsible' },
  { value: 'simple_regime', labelKey: 'storeSettings.form.taxRegimeSimple' },
] as const;
