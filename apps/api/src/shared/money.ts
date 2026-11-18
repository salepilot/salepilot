const copFormat = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

/** Pesos colombianos enteros con el formato de es-CO, para mensajes que ve la persona (`$ 40.000`). */
export const formatCop = (amountCop: number): string => copFormat.format(amountCop);
