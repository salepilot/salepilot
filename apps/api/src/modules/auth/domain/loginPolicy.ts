/**
 * PROPUESTA (ajustable): 5 contraseñas incorrectas por correo en 15 minutos bloquean el acceso con contraseña
 * hasta que el fallo más antiguo salga de la ventana. Entrar con código sigue disponible.
 */
export const LOGIN_POLICY = {
  maxFailures: 5,
  windowMinutes: 15,
} as const;
