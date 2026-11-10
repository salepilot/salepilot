/** Mensaje de desarrollo cuando la API responde sin cuerpo (no se muestra al público). */
export const EMPTY_RESPONSE_ERROR = 'empty_store_settings';

/** Id del texto que explica por qué no se puede publicar (para aria-describedby). */
export const PUBLISH_BLOCKED_ID = 'publish-blocked';

/** Id del aviso de «guarda antes de publicar» (para aria-describedby). */
export const PUBLISH_DIRTY_ID = 'publish-dirty';

/** Ids de las secciones del formulario que resuelven requisitos de publicación (no texto visible). */
export const SETTINGS_SECTION_IDS = {
  legal: 'settings-legal',
  review: 'settings-review',
  policies: 'settings-policies',
} as const;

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

/** Pestañas de «Mi tienda»; la activa viaja en la URL (`?tab=`) para sobrevivir a la recarga. */
export const STORE_TABS = { summary: 'summary', legal: 'legal', policies: 'policies', payments: 'payments', purchase: 'purchase', extensions: 'extensions', appearance: 'appearance' } as const;
export type StoreTab = (typeof STORE_TABS)[keyof typeof STORE_TABS];
export const STORE_TAB_PARAM = 'tab';
/** Documento abierto en el editor de políticas (`?policy=`); se puede recargar y compartir. */
export const STORE_POLICY_PARAM = 'policy';
/** La apariencia tiene su propio editor a pantalla completa; no es una pestaña de este formulario. */
export type VisibleStoreTab = Exclude<StoreTab, 'appearance'>;
export const STORE_TAB_ORDER: readonly VisibleStoreTab[] = [
  STORE_TABS.summary,
  STORE_TABS.legal,
  STORE_TABS.policies,
  STORE_TABS.payments,
  STORE_TABS.purchase,
  STORE_TABS.extensions,
];

/** Campo del formulario multipart que indica qué imagen de la apariencia se sube (logo, portada o historia). */
export const APPEARANCE_IMAGE_KIND_FIELD = 'kind';

/** Parámetros con los que el servidor devuelve a «Pagos» tras autorizar la cuenta de Mercado Pago. */
export const PAYMENT_CONNECTED_PARAM = 'connected';
export const PAYMENT_ERROR_PARAM = 'error';

/** Datos de la transferencia que son obligatorios cuando está activa. */
export const BANK_TRANSFER_REQUIRED_FIELDS = ['bankName', 'accountNumber', 'holderName'] as const;
export const BANK_TRANSFER_GROUP = 'bankTransfer';
