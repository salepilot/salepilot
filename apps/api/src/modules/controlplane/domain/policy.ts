/**
 * Política de sesión del Control Plane. PROPUESTA (ajustable): sesiones cortas porque es el plano más privilegiado.
 * Los plazos de acceso y refresh salen de la configuración (`CP_ACCESS_TOKEN_TTL_SECONDS`, `CP_REFRESH_TTL_HOURS`).
 */
export const CP_POLICY = {
  /** Vida del token de un solo uso entre contraseña y código. */
  mfaTokenTtlSeconds: 300,
  /** Códigos erróneos tolerados por token de MFA antes de invalidarlo. */
  mfaMaxAttempts: 5,
  /** Intentos de contraseña por IP y por correo en la ventana. */
  loginByIp: { scope: 'cp-login-ip', limit: 20, windowSeconds: 900 },
  loginByEmail: { scope: 'cp-login-email', limit: 5, windowSeconds: 900 },
  mfaByIp: { scope: 'cp-mfa-ip', limit: 20, windowSeconds: 900 },
  refreshByIp: { scope: 'cp-refresh-ip', limit: 60, windowSeconds: 900 },
  /** Cuánto se recuerda el resultado de una operación idempotente. */
  idempotencyTtlHours: 24,
} as const;

/** Mismo mensaje para correo inexistente, contraseña errónea, cuenta deshabilitada o sin segundo factor. */
export const CP_LOGIN_FAILED_MESSAGE = 'No fue posible iniciar sesión con esos datos.';

/** Cabecera `Idempotency-Key`: UUID u otro valor opaco de 16 a 128 caracteres seguros. */
export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
