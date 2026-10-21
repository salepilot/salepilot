/**
 * Payment and Trial Configuration
 * Configured via environment variables:
 * - VITE_TRIAL_DAYS
 * - VITE_TEST_CARD_NUMBER
 * - VITE_TEST_CARD_EXPIRY
 * - VITE_TEST_CARD_CVC
 */

export const getTrialConfig = () => {
  const envDays = import.meta.env.VITE_TRIAL_DAYS;
  const parsed = Number(envDays);
  return {
    totalDays: !isNaN(parsed) && parsed > 0 ? parsed : 7,
  };
};

export const getTestCardConfig = () => {
  const number = (import.meta.env.VITE_TEST_CARD_NUMBER || '1111 1111 1111 1111').trim();
  const expiry = (import.meta.env.VITE_TEST_CARD_EXPIRY || '08/30').trim();
  const cvc = (import.meta.env.VITE_TEST_CARD_CVC || '432').trim();

  return {
    number,
    expiry,
    cvc,
    // Clean normalized number without spaces for comparison
    cleanNumber: number.replace(/\s+/g, ''),
  };
};

/**
 * Validates whether entered payment info matches the standard test card
 */
export const validateTestCard = (cardNumber: string, expiry: string, cvc: string): { valid: boolean; message?: string } => {
  const testCard = getTestCardConfig();
  const cleanInputNumber = cardNumber.replace(/\s+/g, '');
  const cleanInputExpiry = expiry.trim();
  const cleanInputCvc = cvc.trim();

  if (cleanInputNumber !== testCard.cleanNumber) {
    return {
      valid: false,
      message: `Número de tarjeta inválido. Utiliza la tarjeta estándar: ${testCard.number}`
    };
  }

  if (cleanInputExpiry !== testCard.expiry) {
    return {
      valid: false,
      message: `Fecha de vencimiento incorrecta. Utiliza: ${testCard.expiry}`
    };
  }

  if (cleanInputCvc !== testCard.cvc) {
    return {
      valid: false,
      message: `Código CVC incorrecto. Utiliza: ${testCard.cvc}`
    };
  }

  return { valid: true };
};
