import type { BotConfigFormValues } from './validation';

/** Compara dos valores del formulario sin depender del orden en que se escribieron las claves. */
const areEqual = (left: unknown, right: unknown): boolean => {
  if (Object.is(left, right)) return true;
  if (typeof left !== 'object' || left === null || typeof right !== 'object' || right === null) return false;

  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) return false;
    return left.every((item, index) => areEqual(item, right[index]));
  }

  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const leftKeys = Object.keys(leftRecord);
  const rightKeys = Object.keys(rightRecord);
  if (leftKeys.length !== rightKeys.length) return false;
  return leftKeys.every((key) => key in rightRecord && areEqual(leftRecord[key], rightRecord[key]));
};

/** Solo hay cambios reales cuando el borrador difiere de la configuración guardada. */
export const areBotValuesEqual = (left: BotConfigFormValues, right: BotConfigFormValues): boolean =>
  areEqual(left, right);
