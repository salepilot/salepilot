/** Estrecha un valor posiblemente indefinido en las pruebas (índices con `noUncheckedIndexedAccess`). */
export const expectDefined = <T>(value: T | undefined | null, label = 'valor'): T => {
  if (value === undefined || value === null) throw new Error(`Se esperaba ${label} definido`);
  return value;
};
