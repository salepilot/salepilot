const copFormat = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

/** Pesos colombianos enteros con el formato de es-CO, para mensajes que ve la persona (`$ 40.000`). */
export const formatCop = (amountCop: number): string => copFormat.format(amountCop);

/** Tope de seguridad: ningún pedido legítimo se acerca a mil millones de pesos. */
const MAX_PESOS = 10_000_000_000;

/**
 * Pesos enteros a centavos. SalePilot guarda todo `*Cop` en pesos (decisión B9) y Wompi cobra y reembolsa en centavos
 * (`amount_in_cents`): toda cifra que sale hacia la pasarela pasa por aquí, para no cobrar 100 veces menos ni más.
 */
export const copToCents = (pesos: number): number => {
  if (!Number.isSafeInteger(pesos) || pesos < 0 || pesos > MAX_PESOS) {
    throw new RangeError('El monto en pesos no es válido.');
  }
  return pesos * 100;
};
