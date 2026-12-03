import { formatCop } from './money.js';

/**
 * Catálogo único de errores. Los códigos y estados salen de `api/openapi.yaml` (components.responses):
 * 400 bad_request, 401 unauthenticated, 402 plan_limit_reached / feature_not_in_plan / trial_expired, 403 forbidden, 404 not_found,
 * 409 already_member / invitation_pending / invitation_not_pending / last_owner / self_modification (equipo),
 * 422 validation_failed, 429 rate_limit_exceeded, 500 internal_server_error.
 * `service_unavailable` es solo de `/ready` (operación de infraestructura, fuera del contrato).
 */
export const ERROR_CODES = {
  badRequest: 'bad_request',
  unauthenticated: 'unauthenticated',
  forbidden: 'forbidden',
  authCodeInvalid: 'AUTH_CODE_INVALID',
  reauthRequired: 'reauth_required',
  authRateLimited: 'AUTH_RATE_LIMITED',
  authSignupSessionExpired: 'AUTH_SIGNUP_SESSION_EXPIRED',
  authCodeUnavailable: 'AUTH_CODE_UNAVAILABLE',
  authProviderError: 'AUTH_PROVIDER_ERROR',
  authPasskeyInvalid: 'AUTH_PASSKEY_INVALID',
  authMfaChallengeExpired: 'AUTH_MFA_CHALLENGE_EXPIRED',
  mfaAlreadyEnabled: 'mfa_already_enabled',
  mfaNotEnabled: 'mfa_not_enabled',
  mfaSetupExpired: 'mfa_setup_expired',
  authLastMethod: 'AUTH_LAST_METHOD',
  passkeyExists: 'passkey_exists',
  passkeyLimitReached: 'passkey_limit_reached',
  captchaFailed: 'CAPTCHA_FAILED',
  storeUnavailable: 'store_unavailable',
  storeSuspended: 'store_suspended',
  accountNotOperational: 'account_not_operational',
  impersonationReadOnly: 'impersonation_read_only',
  tenantStateConflict: 'tenant_state_conflict',
  trialNotExtendable: 'trial_not_extendable',
  subscriptionManagedByGateway: 'subscription_managed_by_gateway',
  grantNotActive: 'grant_not_active',
  planChangeImpactsTenants: 'plan_change_impacts_tenants',
  requestAlreadyClosed: 'request_already_closed',
  blockExists: 'abuse_block_exists',
  notSandboxTenant: 'not_sandbox_tenant',
  blockNotActive: 'abuse_block_not_active',
  storeNotReady: 'store_not_ready',
  versionConflict: 'version_conflict',
  appearanceContrast: 'appearance_contrast',
  variantRequired: 'variant_required',
  outOfStock: 'out_of_stock',
  insufficientStock: 'insufficient_stock',
  minimumOrderNotMet: 'minimum_order_not_met',
  priceChanged: 'price_changed',
  shippingChanged: 'shipping_changed',
  productUnavailable: 'product_unavailable',
  policiesChanged: 'policies_changed',
  tooManyPendingOrders: 'too_many_pending_orders',
  invalidTransition: 'invalid_transition',
  orderConflict: 'order_conflict',
  conversationConflict: 'conversation_conflict',
  callbackExists: 'callback_exists',
  shipmentExists: 'shipment_exists',
  invoiceExists: 'invoice_exists',
  integrationNotConnected: 'integration_not_connected',
  shipmentRejected: 'shipment_rejected',
  invoiceRejected: 'invoice_rejected',
  invalidWebhookUrl: 'invalid_webhook_url',
  callbackNotAvailable: 'callback_not_available',
  contactExists: 'contact_exists',
  alreadyPaid: 'already_paid',
  notRefundable: 'not_refundable',
  refundRejected: 'refund_rejected',
  refundExceedsBalance: 'refund_exceeds_balance',
  refundLimitReached: 'refund_limit_reached',
  idempotencyKeyReused: 'idempotency_key_reused',
  orderNotEligible: 'order_not_eligible',
  invalidCredentials: 'invalid_credentials',
  paymentNotConfigured: 'payment_not_configured',
  paymentProviderError: 'payment_provider_error',
  providerError: 'provider_error',
  notFound: 'not_found',
  planLimitReached: 'plan_limit_reached',
  featureNotInPlan: 'feature_not_in_plan',
  trialExpired: 'trial_expired',
  noPaidSubscription: 'no_paid_subscription',
  renewalNotDue: 'renewal_not_due',
  samePlan: 'same_plan',
  planMismatch: 'plan_mismatch',
  invalidFile: 'invalid_file',
  slugTaken: 'slug_taken',
  skuTaken: 'sku_taken',
  nameTaken: 'name_taken',
  categoryInUse: 'category_in_use',
  alreadyMember: 'already_member',
  invitationPending: 'invitation_pending',
  invitationNotPending: 'invitation_not_pending',
  lastOwner: 'last_owner',
  selfModification: 'self_modification',
  validationFailed: 'validation_failed',
  rateLimited: 'rate_limit_exceeded',
  internal: 'internal_server_error',
  unavailable: 'service_unavailable',
} as const;

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  requestId: string;
}

/** Error esperado de la aplicación: su mensaje ya es apto para la persona usuaria. */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;
  /** Segundos para la cabecera `Retry-After` (429 y 503). */
  readonly retryAfterSeconds?: number;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

/** Mensajes genéricos en español (es-CO). Nunca el mensaje crudo de una excepción. */
const MESSAGES = {
  badRequest: 'La solicitud no se pudo procesar.',
  unauthenticated: 'Sesión no válida o token expirado. Por favor inicia sesión nuevamente.',
  forbidden: 'No tienes permisos suficientes para realizar esta acción.',
  notFound: 'No encontramos lo que buscas.',
  validationFailed: 'Verifica los campos ingresados en el formulario.',
  rateLimited: 'Has realizado demasiadas solicitudes. Intenta de nuevo más tarde.',
  unavailable: 'El servicio no está disponible por ahora.',
  internal: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
} as const;

export const unauthenticated = (): AppError =>
  new AppError(401, ERROR_CODES.unauthenticated, MESSAGES.unauthenticated);

export const authCodeInvalid = (): AppError =>
  new AppError(
    400,
    ERROR_CODES.authCodeInvalid,
    'El código no es válido o venció. Solicita uno nuevo e inténtalo otra vez.',
  );

/** Acción sensible sin confirmar la identidad hace poco (token de `POST /auth/reauth` ausente, vencido o de otra persona). */
export const reauthRequired = (): AppError => new AppError(403, ERROR_CODES.reauthRequired, 'Confirma tu identidad para continuar.');

export const authRateLimited = (retryAfterSeconds: number): AppError =>
  new AppError(
    429,
    ERROR_CODES.authRateLimited,
    'Has realizado demasiadas solicitudes. Intenta de nuevo más tarde.',
    undefined,
    Math.max(1, Math.ceil(retryAfterSeconds)),
  );

export const authCodeUnavailable = (retryAfterSeconds: number): AppError =>
  new AppError(
    503,
    ERROR_CODES.authCodeUnavailable,
    'Por ahora no podemos enviar códigos. Usa contraseña o Google para continuar.',
    undefined,
    Math.max(1, Math.ceil(retryAfterSeconds)),
  );

export const authSignupSessionExpired = (): AppError =>
  new AppError(
    401,
    ERROR_CODES.authSignupSessionExpired,
    'La sesión de registro venció. Vuelve a verificar tu correo.',
  );

/** 502 del contrato: Google no está configurado o no respondió. Nunca lleva el motivo ni datos del proveedor. */
export const authProviderError = (): AppError =>
  new AppError(
    502,
    ERROR_CODES.authProviderError,
    'No fue posible completar el acceso con el proveedor. Inténtalo otra vez.',
  );

/** El contrato usa 401 al iniciar sesión con passkey y 400 al registrarla. El mensaje es el mismo. */
export const authPasskeyInvalid = (statusCode: 400 | 401): AppError =>
  new AppError(statusCode, ERROR_CODES.authPasskeyInvalid, 'No pudimos verificar la passkey. Inténtalo de nuevo.');

/** El reto del segundo paso no existe, venció o agotó sus intentos: hay que volver a identificarse. */
export const authMfaChallengeExpired = (): AppError =>
  new AppError(401, ERROR_CODES.authMfaChallengeExpired, 'La verificación venció. Vuelve a iniciar sesión.');

export const mfaAlreadyEnabled = (): AppError =>
  new AppError(409, ERROR_CODES.mfaAlreadyEnabled, 'La verificación en dos pasos ya está activada.');

export const mfaNotEnabled = (): AppError => new AppError(409, ERROR_CODES.mfaNotEnabled, 'La verificación en dos pasos no está activada.');

export const mfaSetupExpired = (): AppError => new AppError(409, ERROR_CODES.mfaSetupExpired, 'La activación venció. Empieza de nuevo.');

export const mfaUnavailable = (): AppError =>
  new AppError(503, ERROR_CODES.unavailable, 'La verificación en dos pasos no está disponible por ahora.');

export const authLastMethod = (): AppError =>
  new AppError(409, ERROR_CODES.authLastMethod, 'Agrega otro método de acceso antes de quitar este.');

/** 409: esa credencial ya está registrada. */
export const passkeyExists = (): AppError =>
  new AppError(409, ERROR_CODES.passkeyExists, 'Esa passkey ya está registrada.');

/** 409: la cuenta alcanzó el máximo de passkeys. */
export const passkeyLimitReached = (limit: number): AppError =>
  new AppError(409, ERROR_CODES.passkeyLimitReached, 'Alcanzaste el máximo de passkeys. Elimina una para agregar otra.', { limit });

/** 404 de la tienda pública: no existe, está en borrador o suspendida. Nunca dice cuál de los casos es. */
export const storeUnavailable = (): AppError =>
  new AppError(404, ERROR_CODES.storeUnavailable, 'Esta tienda aún no está disponible.');

/** 503: el negocio está suspendido por la plataforma. `seller` es solo el canal de atención que el vendedor ya publica. */
export interface StoreSuspendedSeller {
  name: string;
  supportEmail: string;
  phone: string;
}

export const storeSuspended = (seller: StoreSuspendedSeller): AppError =>
  new AppError(503, ERROR_CODES.storeSuspended, 'Esta tienda está temporalmente no disponible.', { seller: { ...seller } });

/** 403: el negocio está suspendido por la plataforma; el panel no opera hasta que se reactive. Sin motivo ni datos del cambio. */
export const accountNotOperational = (): AppError =>
  new AppError(
    403,
    ERROR_CODES.accountNotOperational,
    'Tu cuenta no está operativa por ahora. Contacta a soporte para revisar el estado de tu negocio.',
  );

/** 403: la sesión es una suplantación de solo lectura y la operación escribe. */
export const impersonationReadOnly = (): AppError =>
  new AppError(403, ERROR_CODES.impersonationReadOnly, 'Estás viendo este negocio en modo de solo lectura: no se pueden hacer cambios.');

/** 409: la prueba no se puede extender (el negocio ya paga, venció hace más que la retención o llegó al máximo de extensiones). */
export const trialNotExtendable = (message: string): AppError => new AppError(409, ERROR_CODES.trialNotExtendable, message);

/** 409: la suscripción la cobra la pasarela; el Control Plane no la reemplaza a mano. */
export const subscriptionManagedByGateway = (): AppError =>
  new AppError(409, ERROR_CODES.subscriptionManagedByGateway, 'Este negocio paga con la pasarela: cambia su plan desde ahí, no a mano.');

/** 409: el cambio de planes afecta a negocios que hoy usan más que el nuevo cupo o pierden una función; hay que confirmarlo. */
export const planChangeImpactsTenants = (impacts: readonly unknown[]): AppError =>
  new AppError(409, ERROR_CODES.planChangeImpactsTenants, 'El cambio afecta a negocios que ya usan más que el nuevo cupo o perderían una función. Revisa el detalle y confirma para continuar.', { impacts });

/** 409: la solicitud ya estaba cerrada. */
export const requestAlreadyClosed = (): AppError => new AppError(409, ERROR_CODES.requestAlreadyClosed, 'Esa solicitud ya estaba cerrada. Recarga la lista.');

/** 409: el negocio no está etiquetado como de pruebas; solo esos aceptan estados forzados y restablecimiento. */
export const notSandboxTenant = (): AppError => new AppError(409, ERROR_CODES.notSandboxTenant, 'Ese negocio no está etiquetado como de pruebas: no se puede forzar su estado ni restablecerlo.');

/** 409: ese origen ya tiene un bloqueo vigente (o se llegó al máximo de bloqueos). */
export const blockExists = (message: string): AppError => new AppError(409, ERROR_CODES.blockExists, message);

/** 409: el bloqueo ya no estaba vigente. */
export const blockNotActive = (): AppError => new AppError(409, ERROR_CODES.blockNotActive, 'Ese bloqueo ya había vencido o estaba liberado.');

/** 409: el cupo extra ya estaba retirado o vencido. */
export const grantNotActive = (): AppError => new AppError(409, ERROR_CODES.grantNotActive, 'Ese cupo extra ya estaba retirado o vencido.');

/** 409: el estado del negocio ya cambió (otra persona lo suspendió o reactivó); hay que recargar la ficha. */
export const tenantStateConflict = (): AppError =>
  new AppError(409, ERROR_CODES.tenantStateConflict, 'El estado del negocio cambió mientras lo revisabas. Recarga la ficha para ver el estado actual.');

/** 422 al publicar: `details.missing` lista las claves de los requisitos pendientes. */
export const storeNotReady = (missing: readonly string[]): AppError =>
  new AppError(422, ERROR_CODES.storeNotReady, 'La tienda aún no cumple los requisitos para publicarse.', { missing });

/** 409: la configuración cambió desde que se leyó (otra persona la guardó); hay que volver a cargarla. */
export const stockChanged = (): AppError =>
  new AppError(409, ERROR_CODES.versionConflict, 'El inventario cambió mientras editabas. Vuelve a cargar el producto e inténtalo de nuevo.');
export const versionConflict = (): AppError =>
  new AppError(409, ERROR_CODES.versionConflict, 'La configuración cambió mientras la editabas. Vuelve a cargarla e inténtalo de nuevo.');

/** 422 del carrito: el producto tiene varias variantes y no se eligió una. */
export const variantRequired = (): AppError =>
  new AppError(422, ERROR_CODES.variantRequired, 'Elige una variante de este producto antes de agregarlo al carrito.');

/** 409 del carrito: la variante no tiene existencias. */
export const outOfStock = (): AppError =>
  new AppError(409, ERROR_CODES.outOfStock, 'Este producto no tiene existencias disponibles.', { available: 0 });

/** 409 del carrito: hay menos unidades que las pedidas; `details.available` dice cuántas se pueden comprar. */
export const insufficientStock = (available: number): AppError =>
  new AppError(409, ERROR_CODES.insufficientStock, `Solo quedan ${available} unidades disponibles de este producto.`, { available });

/** 429 del checkout: ese teléfono ya tiene demasiados pedidos sin confirmar en la tienda. */
export const tooManyPendingOrders = (): AppError =>
  new AppError(429, ERROR_CODES.tooManyPendingOrders, 'Ya tienes varios pedidos pendientes en esta tienda. Escríbele al negocio antes de hacer otro.');

/** 422 del checkout: el subtotal con impuestos no alcanza la compra mínima que definió el negocio. */
export const minimumOrderNotMet = (minimumOrderCop: number, subtotalCop: number): AppError =>
  new AppError(
    422,
    ERROR_CODES.minimumOrderNotMet,
    `La compra mínima de esta tienda es de ${formatCop(minimumOrderCop)}. Agrega más productos para continuar.`,
    { minimumOrderCop, subtotalCop },
  );

/** 409 al completar: el precio de una línea cambió desde que el comprador la vio. */
export const priceChanged = (details: { productId: string; oldPriceCop: number; newPriceCop: number }): AppError =>
  new AppError(409, ERROR_CODES.priceChanged, 'El precio de un producto de tu carrito cambió. Revisa tu carrito antes de continuar.', details);

/** 409 al completar: el negocio cambió el costo del envío que se había mostrado. */
export const shippingChanged = (details: { oldShippingCostCop: number; newShippingCostCop: number }): AppError =>
  new AppError(409, ERROR_CODES.shippingChanged, 'El costo del envío cambió. Revisa el total antes de confirmar.', details);

/** 409 al completar: un producto del carrito ya no se puede vender. */
export const productUnavailable = (productId: string): AppError =>
  new AppError(409, ERROR_CODES.productUnavailable, 'Un producto de tu carrito ya no está disponible. Quítalo para continuar.', { productId });

/** 409 al completar: las políticas cambiaron desde que la persona las aceptó. */
export const policiesChanged = (currentVersion: number): AppError =>
  new AppError(409, ERROR_CODES.policiesChanged, 'Las políticas de la tienda cambiaron. Vuelve a leerlas y aceptarlas para continuar.', { currentVersion });

/** 409: el pedido no admite ese cambio de estado. */
export const invalidTransition = (from: string, to: string): AppError =>
  new AppError(409, ERROR_CODES.invalidTransition, 'El pedido no puede pasar a ese estado desde el actual.', { from, to });

/** 409: la conversación ya cambió (otra persona la tomó, la cerró o la liberó) desde que se abrió. */
export const conversationConflict = (currentStatus: string, assigneeId: string | null): AppError =>
  new AppError(409, ERROR_CODES.conversationConflict, 'La conversación cambió mientras la atendías. Ábrela de nuevo para ver su estado.', { currentStatus, assigneeId });

/** 422: WhatsApp solo permite texto libre dentro de las 24 horas siguientes al último mensaje del cliente. */
/** 409: la conversación ya tiene una devolución de llamada pendiente con otra fecha. */
export const callbackExists = (preferredAt: string): AppError =>
  new AppError(409, ERROR_CODES.callbackExists, 'Esta conversación ya tiene una devolución de llamada pendiente.', { preferredAt });

/** 409: la conversación no tiene un traspaso diferido con devolución de llamada disponible. */
export const callbackNotAvailable = (): AppError =>
  new AppError(409, ERROR_CODES.callbackNotAvailable, 'Esta conversación no admite una devolución de llamada.');

/** 502: un proveedor de envío o facturación no está configurado en este entorno o no respondió. Nunca lleva dirección, cabeceras ni cuerpo. */
export const providerUnavailable = (): AppError =>
  new AppError(502, ERROR_CODES.providerError, 'El proveedor no respondió. Inténtalo de nuevo en unos minutos.');

export const shipmentExists = (): AppError => new AppError(409, ERROR_CODES.shipmentExists, 'Este pedido ya tiene una guía de envío.');
export const invoiceExists = (): AppError => new AppError(409, ERROR_CODES.invoiceExists, 'Este pedido ya tiene una factura.');
export const integrationNotConnected = (kind: 'shipping' | 'invoicing'): AppError =>
  new AppError(409, ERROR_CODES.integrationNotConnected, kind === 'shipping' ? 'Conecta una transportadora para crear la guía.' : 'Conecta un proveedor de facturación para emitir la factura.');
/** 422: el proveedor rechazó la solicitud; `reason` ya viene en lenguaje claro (nunca el texto crudo del proveedor). */
export const shipmentRejected = (reason: string): AppError => new AppError(422, ERROR_CODES.shipmentRejected, reason);
export const invoiceRejected = (reason: string): AppError => new AppError(422, ERROR_CODES.invoiceRejected, reason);
/** 422: la dirección del webhook no es pública y segura (protección contra SSRF). */
export const invalidWebhookUrl = (): AppError =>
  new AppError(422, ERROR_CODES.invalidWebhookUrl, 'La dirección debe ser https y pública. No se aceptan direcciones locales ni privadas.');

export const outsideWindow = (): AppError =>
  new AppError(422, ERROR_CODES.validationFailed, 'Pasaron más de 24 horas desde el último mensaje del cliente. WhatsApp solo permite responder con una plantilla aprobada.', {
    field: 'conversation',
    error: 'Fuera de la ventana de 24 horas de WhatsApp.',
    code: 'outside_window',
  });

/** 409: el pedido ya cambió de estado desde que la persona lo abrió. */
export const orderConflict = (currentStatus: string): AppError =>
  new AppError(409, ERROR_CODES.orderConflict, 'El pedido cambió mientras lo revisabas. Vuelve a abrirlo e inténtalo de nuevo.', { currentStatus });

/** 409: ya hay un contacto con ese teléfono. */
export const contactExists = (contactId: string): AppError =>
  new AppError(409, ERROR_CODES.contactExists, 'Ya existe un contacto con ese teléfono.', { contactId });

/** 409: el pedido ya está pagado; no se genera otro enlace de pago. */
export const alreadyPaid = (): AppError =>
  new AppError(409, ERROR_CODES.alreadyPaid, 'Este pedido ya está pagado.');

/** 409: el estado del pedido o de su pago no admite un enlace de pago (contra entrega, reembolsado, cancelado, entregado…). */
export const orderNotEligible = (): AppError =>
  new AppError(409, ERROR_CODES.orderNotEligible, 'Este pedido no admite un enlace de pago en su estado actual.');

/** 409: el pedido o el incidente no admite un reembolso desde SalePilot (no se pagó en línea, ya se reembolsó o no es de dinero). */
export const notRefundable = (): AppError =>
  new AppError(409, ERROR_CODES.notRefundable, 'Esto no se puede reembolsar desde SalePilot en su estado actual.');

/** 409: se pidió devolver más de lo que queda por reembolsar (cobrado menos lo devuelto y lo reservado por reembolsos en curso). */
export const refundExceedsBalance = (refundableCop: number): AppError =>
  new AppError(409, ERROR_CODES.refundExceedsBalance, 'El monto supera lo que queda por reembolsar de este pedido.', { refundableCop });

/** 409: el pedido alcanzó el máximo de reembolsos; los siguientes se hacen desde el panel de la pasarela. */
export const refundLimitReached = (): AppError =>
  new AppError(409, ERROR_CODES.refundLimitReached, 'Este pedido alcanzó el máximo de reembolsos desde SalePilot.');

/** 409: la clave de idempotencia ya se usó con otros datos. Una clave nueva se genera por cada intento distinto. */
export const idempotencyKeyReused = (): AppError =>
  new AppError(409, ERROR_CODES.idempotencyKeyReused, 'Esa clave de idempotencia ya se usó con otros datos.');

/** 422: la pasarela no aceptó anular la transacción (depende del medio de pago). Nunca lleva el motivo del proveedor. */
export const refundRejected = (): AppError =>
  new AppError(422, ERROR_CODES.refundRejected, 'La pasarela no aceptó el reembolso de esta transacción. Hazlo desde el panel de la pasarela.');

/** 422: la pasarela rechazó las llaves o no tienen el formato esperado. `details.fields` dice cuáles; nunca el valor. */
export const invalidCredentials = (fields: readonly FieldError[]): AppError =>
  new AppError(422, ERROR_CODES.invalidCredentials, 'La pasarela no aceptó las credenciales. Revísalas e inténtalo de nuevo.', {
    field: fields[0]?.field ?? '',
    error: fields[0]?.error ?? '',
    fields,
  });

/** 422: el proveedor (transportadora o facturación) rechazó las credenciales. `details.fields` dice cuáles; nunca el valor. */
export const invalidProviderCredentials = (fields: readonly FieldError[]): AppError =>
  new AppError(422, ERROR_CODES.invalidCredentials, 'El proveedor no aceptó las credenciales. Revísalas e inténtalo de nuevo.', {
    field: fields[0]?.field ?? '',
    error: fields[0]?.error ?? '',
    fields,
  });

/** 422: el negocio no tiene una pasarela conectada y lista para cobrar. */
export const paymentNotConfigured = (): AppError =>
  new AppError(422, ERROR_CODES.paymentNotConfigured, 'Conecta una pasarela de pago antes de generar enlaces de cobro.');

/** 502: la pasarela no respondió a tiempo o falló. Nunca lleva dirección, cabeceras ni cuerpo del proveedor. */
export const paymentProviderError = (): AppError =>
  new AppError(502, ERROR_CODES.paymentProviderError, 'La pasarela de pagos no respondió. Inténtalo de nuevo en unos minutos.');

/** 502: el proveedor de canales (Meta) no está configurado o no respondió. Nunca lleva dirección, cabeceras ni cuerpo del proveedor. */
export const channelProviderError = (): AppError =>
  new AppError(502, ERROR_CODES.providerError, 'No pudimos iniciar la conexión con el proveedor. Inténtalo de nuevo.');

/** 502: el modelo de lenguaje no está configurado o no respondió. Nunca lleva el prompt, la respuesta ni datos del proveedor. */
export const llmProviderError = (): AppError =>
  new AppError(502, ERROR_CODES.providerError, 'La IA no respondió. Inténtalo de nuevo en unos minutos.');

export const captchaFailed = (): AppError =>
  new AppError(400, ERROR_CODES.captchaFailed, 'No fue posible validar la solicitud. Inténtalo otra vez.');

export const forbidden = (): AppError => new AppError(403, ERROR_CODES.forbidden, MESSAGES.forbidden);

export const notFound = (): AppError => new AppError(404, ERROR_CODES.notFound, MESSAGES.notFound);

export const rateLimited = (retryAfterSeconds: number): AppError =>
  new AppError(429, ERROR_CODES.rateLimited, MESSAGES.rateLimited, undefined, Math.max(1, Math.ceil(retryAfterSeconds)));

const LIMIT_MESSAGES: Readonly<Record<string, string>> = {
  seats: 'Has alcanzado el límite de integrantes de tu plan actual.',
  messages_month: 'Has alcanzado el límite de mensajes de tu plan actual.',
  channels: 'Has alcanzado el límite de canales de tu plan actual.',
  connectors: 'Has alcanzado el límite de integraciones de tu plan actual.',
  ai_tokens: 'Has alcanzado el límite de uso de IA de tu plan actual.',
};

/** 402 del contrato: `details` trae la métrica, el uso actual y el límite del plan. */
export const planLimitReached = (details: { metric: string; currentUsage: number; planLimit: number }): AppError =>
  new AppError(
    402,
    ERROR_CODES.planLimitReached,
    LIMIT_MESSAGES[details.metric] ?? 'Has alcanzado el límite de tu plan actual.',
    details,
  );

/** 402 del contrato: la función no está en el plan; `details` dice cuál plan la incluye. */
export const featureNotInPlan = (details: {
  feature: string;
  requiredPlan: string | null;
  currentPlan: string;
}): AppError =>
  new AppError(402, ERROR_CODES.featureNotInPlan, 'La función solicitada no está disponible en tu plan actual.', details);

/** 402 del contrato: la prueba terminó y no hay plan de pago; solo se puede leer hasta elegir uno. */
export const trialExpired = (details: {
  trialEndedAt: string | null;
  gracePeriodEndsAt: string | null;
  dataRetentionEndsAt: string | null;
}): AppError =>
  new AppError(
    402,
    ERROR_CODES.trialExpired,
    'Tu periodo de prueba terminó. Elige un plan para continuar.',
    details,
  );

/** 409: la suscripción no es de pago, así que no hay nada que cancelar ni reactivar. */
export const noPaidSubscription = (): AppError =>
  new AppError(409, ERROR_CODES.noPaidSubscription, 'Tu negocio no tiene una suscripción de pago activa.');

/** 503: los cobros dependen de la pasarela (Wompi), que aún no está conectada. */
export const billingUnavailable = (): AppError =>
  new AppError(503, ERROR_CODES.unavailable, 'Los pagos aún no están habilitados. Inténtalo más adelante.');

/** 409: aún no toca renovar; el periodo vigente está pagado y fuera de la ventana de renovación. */
export const renewalNotDue = (): AppError =>
  new AppError(409, ERROR_CODES.renewalNotDue, 'Tu plan está al día. Podrás renovarlo cuando se acerque el fin del periodo.');

/** 409: ya está en ese plan y no hay un cambio programado que cancelar. */
export const samePlan = (): AppError => new AppError(409, ERROR_CODES.samePlan, 'Ya estás en ese plan.');

/** 409 del contrato: el plan de destino no admite el uso actual; `details` trae la métrica, el uso y el cupo del plan de destino. */
export const planDowngradeBlocked = (details: { metric: string; currentUsage: number; planLimit: number }): AppError =>
  new AppError(
    409,
    ERROR_CODES.planLimitReached,
    'Tu uso actual supera los cupos de ese plan. Reduce el uso antes de cambiar.',
    details,
  );

export const alreadyMember = (): AppError =>
  new AppError(409, ERROR_CODES.alreadyMember, 'Esa persona ya es integrante del equipo.');

export const invitationPending = (): AppError =>
  new AppError(409, ERROR_CODES.invitationPending, 'Ese correo ya tiene una invitación pendiente.');

export const invitationNotPending = (): AppError =>
  new AppError(409, ERROR_CODES.invitationNotPending, 'Esa invitación ya no está pendiente.');

export const lastOwner = (): AppError =>
  new AppError(409, ERROR_CODES.lastOwner, 'El negocio debe conservar al menos un owner.');

export const selfModification = (): AppError =>
  new AppError(409, ERROR_CODES.selfModification, 'No puedes cambiar ni quitar tu propio acceso.');

/** 422 `invalid_file` del contrato (subida de imágenes): el mensaje siempre es apto para la persona. */
export const invalidFile = (message: string): AppError =>
  new AppError(422, ERROR_CODES.invalidFile, message, { field: 'file', error: message });

/** 409: el slug del producto ya lo usa otro producto del negocio. */
export const slugTaken = (): AppError =>
  new AppError(409, ERROR_CODES.slugTaken, 'Ya existe un producto con esa dirección (slug).');

/** 409: el SKU ya lo usa otro producto del negocio. */
export const skuTaken = (sku: string | null): AppError =>
  new AppError(409, ERROR_CODES.skuTaken, 'Ya existe una variante con ese SKU.', sku ? { sku } : undefined);

/** 409: ya hay una categoría o colección con ese nombre en el negocio. */
export const nameTaken = (): AppError =>
  new AppError(409, ERROR_CODES.nameTaken, 'Ya existe un elemento con ese nombre.');

/** 409: no se borra una categoría que todavía tiene productos. */
export const categoryInUse = (productCount: number): AppError =>
  new AppError(409, ERROR_CODES.categoryInUse, 'La categoría todavía tiene productos. Muévelos antes de eliminarla.', {
    productCount,
  });

export interface FieldError {
  field: string;
  error: string;
}

export const validationFailed = (fields: readonly FieldError[]): AppError =>
  new AppError(422, ERROR_CODES.validationFailed, MESSAGES.validationFailed, {
    // `field` y `error` (primer problema) son la forma del contrato; `fields` lista todos.
    field: fields[0]?.field ?? '',
    error: fields[0]?.error ?? '',
    fields,
  });

const CLIENT_ERROR_CODES: Readonly<Record<number, { code: string; message: string }>> = {
  401: { code: ERROR_CODES.unauthenticated, message: MESSAGES.unauthenticated },
  403: { code: ERROR_CODES.forbidden, message: MESSAGES.forbidden },
  404: { code: ERROR_CODES.notFound, message: MESSAGES.notFound },
  429: { code: ERROR_CODES.rateLimited, message: MESSAGES.rateLimited },
};

const clientStatus = (error: unknown): number | null => {
  if (typeof error !== 'object' || error === null) {
    return null;
  }
  const status: unknown = Reflect.get(error, 'statusCode');
  return typeof status === 'number' && status >= 400 && status < 500 ? status : null;
};

/**
 * Convierte cualquier excepción en el cuerpo `ApiError` del contrato.
 * Nunca devuelve el mensaje crudo de una excepción que no sea `AppError`.
 */
export interface ApiErrorResult {
  statusCode: number;
  body: ApiErrorBody;
  retryAfterSeconds?: number;
}

export const toApiError = (error: unknown, requestId: string): ApiErrorResult => {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      body: { code: error.code, message: error.message, details: error.details, requestId },
      retryAfterSeconds: error.retryAfterSeconds,
    };
  }

  // 4xx propios de Fastify: JSON mal formado, cuerpo demasiado grande, tipo de contenido no admitido.
  const status = clientStatus(error);
  if (status !== null) {
    const known = CLIENT_ERROR_CODES[status];
    return {
      statusCode: status,
      body: { code: known?.code ?? ERROR_CODES.badRequest, message: known?.message ?? MESSAGES.badRequest, requestId },
    };
  }

  return {
    statusCode: 500,
    body: { code: ERROR_CODES.internal, message: MESSAGES.internal, requestId },
  };
};

export const notFoundBody = (requestId: string): ApiErrorBody => ({
  code: ERROR_CODES.notFound,
  message: MESSAGES.notFound,
  requestId,
});

export const unavailableBody = (requestId: string): ApiErrorBody => ({
  code: ERROR_CODES.unavailable,
  message: MESSAGES.unavailable,
  requestId,
});
