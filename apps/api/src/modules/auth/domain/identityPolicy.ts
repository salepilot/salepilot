/** PROPUESTA (ajustable): el `state` de Google y su cookie de enlace valen 10 minutos y se usan una sola vez. */
export const OAUTH_POLICY = {
  stateTtlMinutes: 10,
} as const;

/** PROPUESTA (ajustable): límites de las passkeys. El desafío cubre de sobra el `timeout` de 60 s que ve el navegador. */
export const PASSKEY_POLICY = {
  challengeTtlMinutes: 5,
  maxPerUser: 10,
  timeoutMs: 60_000,
} as const;

/**
 * PROPUESTA (ajustable): fallos de Google y de passkeys por IP. Comparten la colección `login_attempts`, cuyo
 * TTL es la ventana de `LOGIN_POLICY`: esta ventana no puede ser más larga que esa.
 */
export const FEDERATED_ACCESS_POLICY = {
  maxFailures: 10,
  windowMinutes: 15,
} as const;

/** La única ruta a la que se puede volver tras vincular Google (la fija el contrato). */
export const LINK_RETURN_PATH = '/acceso/metodos';

/** Métodos con los que una persona puede entrar. El código por correo es recuperación y no cuenta. */
export const countAccessMethods = (methods: { hasPassword: boolean; identities: number; passkeys: number }): number =>
  (methods.hasPassword ? 1 : 0) + methods.identities + methods.passkeys;
