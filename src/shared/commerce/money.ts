/**
 * Dinero con hasta dos decimales (contrato 0.5.1, R13). Los montos `*Cop` del contrato son `number` con
 * `multipleOf: 0.01`. El servidor decide los importes; estas ayudas solo sirven a los mocks y a la validación de
 * entradas. Se redondea siempre en centésimas, mitad hacia arriba, y se hace una sola vez por línea de dinero
 * (descuento, impuesto, total) para que las líneas mostradas sumen el total.
 */
export const MONEY_DECIMALS = 2;

const MONEY_FACTOR = 10 ** MONEY_DECIMALS;

/** Redondea a centésimas (mitad hacia arriba) sin arrastrar el error binario de coma flotante. */
export const roundMoney = (amount: number): number => Math.round((amount + Number.EPSILON) * MONEY_FACTOR) / MONEY_FACTOR;

/** `true` si el monto es finito, no negativo y no tiene más de dos decimales. */
export const isMoneyAmount = (amount: number): boolean =>
  Number.isFinite(amount) && amount >= 0 && Math.abs(roundMoney(amount) - amount) < 1e-9;

/** `true` si el monto tiene parte decimal (se muestra con dos decimales; si no, sin ellos). */
export const hasMoneyFraction = (amount: number): boolean => !Number.isInteger(roundMoney(amount));

/** Texto de un monto escrito a mano: dígitos con coma o punto como separador decimal (hasta dos decimales). */
const MONEY_INPUT_PATTERN = /^\d+(?:[.,]\d{1,2})?$/;

/** Convierte lo que escribe la persona («28900,5» o «28900.50») en número; `null` si no es un monto válido. */
export const parseMoneyInput = (text: string): number | null => {
  const trimmed = text.trim();
  return MONEY_INPUT_PATTERN.test(trimmed) ? Number(trimmed.replace(',', '.')) : null;
};

/** Monto como texto editable: sin separador de miles y con coma decimal solo si tiene fracción («28900,5»). */
export const moneyToInput = (amount: number): string => String(roundMoney(amount)).replace('.', ',');
