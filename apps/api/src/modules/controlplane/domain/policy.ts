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
  /** Intentos de segundo factor (verificación, alta y regeneración de códigos) por cuenta en la ventana. */
  mfaByAccount: { scope: 'cp-mfa-account', limit: 10, windowSeconds: 900 },
  /** Cuánto se recuerda el resultado de una operación idempotente. */
  idempotencyTtlHours: 24,
  /** Códigos de recuperación que se emiten en cada alta o regeneración. */
  recoveryCodesCount: 10,
  /** Con esta cantidad o menos, la interfaz avisa que conviene regenerarlos. */
  recoveryCodesLowThreshold: 3,
} as const;

/**
 * Ventana de alta del segundo factor tras un reset. PROPUESTA (ajustable): 24 h; la configuración la fija con
 * `CP_MFA_ENROLL_WINDOW_HOURS`.
 */
export const CP_MFA_ENROLL_WINDOW_HOURS_DEFAULT = 24;

/** Emisor que muestran las apps de autenticación. */
export const CP_TOTP_ISSUER = 'SalePilot Control';

/** Mismo 409 que el cambio de rol: el Control Plane no puede quedar sin un SUPER_ADMIN activo con MFA operativo. */
export const CP_LAST_SUPER_ADMIN_CODE = 'last_super_admin';

/** Mismo mensaje para correo inexistente, contraseña errónea, cuenta deshabilitada o sin segundo factor. */
export const CP_LOGIN_FAILED_MESSAGE = 'No fue posible iniciar sesión con esos datos.';

/** Cabecera `Idempotency-Key`: UUID u otro valor opaco de 16 a 128 caracteres seguros. */
export const IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
