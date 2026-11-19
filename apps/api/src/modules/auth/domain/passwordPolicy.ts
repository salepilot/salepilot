/**
 * Política de contraseña nueva. PROPUESTA ajustable: mismas reglas que el formulario del front
 * (mínimo 8, una letra y un número) más un máximo de 128 para que argon2 no sea un vector de abuso.
 * El servidor decide: el front solo adelanta el mensaje.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** Devuelve el mensaje del primer problema, o `null` si la contraseña cumple. */
export const checkNewPassword = (password: string): string | null => {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `La contraseña no puede superar ${PASSWORD_MAX_LENGTH} caracteres.`;
  }
  if (!/[A-Za-z]/.test(password)) {
    return 'La contraseña debe incluir al menos una letra.';
  }
  if (!/[0-9]/.test(password)) {
    return 'La contraseña debe incluir al menos un número.';
  }
  return null;
};
