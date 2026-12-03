/** PROPUESTA (ajustable): verificación en dos pasos del panel (docs/backend/decisiones.md). */
export const MFA_POLICY = {
  issuer: 'SalePilot',
  challengeTtlSeconds: 300,
  maxAttemptsPerChallenge: 5,
  setupTtlSeconds: 600,
  recoveryCodeCount: 10,
  /** Paso actual y anterior (OWASP); un paso ya aceptado no se repite. */
  totpWindow: { past: 1, future: 0 },
  /** Códigos de la app, por cuenta: por ventana y por día. */
  attemptsByAccount: { scope: 'mfa-account', limit: 15, windowSeconds: 900 },
  dailyAttemptsByAccount: { scope: 'mfa-account-day', limit: 60, windowSeconds: 86_400 },
  /** Contador aparte: los códigos de recuperación siguen siendo la salida si alguien agota los de la app. */
  recoveryByAccount: { scope: 'mfa-recovery', limit: 15, windowSeconds: 900 },
  setupByAccount: { scope: 'mfa-setup', limit: 15, windowSeconds: 900 },
  /** Al quinto fallo del segundo paso en un día se avisa por correo, una vez: alguien conoce el primer factor. */
  failuresBeforeAlert: { scope: 'mfa-failures', limit: 4, windowSeconds: 86_400 },
  failureAlert: { scope: 'mfa-alert', limit: 1, windowSeconds: 86_400 },
  attemptsByIp: { scope: 'mfa-ip', limit: 100, windowSeconds: 900 },
  /** Cuánto se conserva el registro de activaciones, bajas y uso de códigos de recuperación. */
  eventRetentionDays: 365,
} as const;
