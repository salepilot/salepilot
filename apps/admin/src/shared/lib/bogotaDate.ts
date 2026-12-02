/**
 * Las fechas de los formularios de administración se escriben y se leen en la hora de Bogotá (UTC-5, sin horario de
 * verano), como el resto del Control Plane. El servidor guarda y compara instantes en UTC.
 */
const BOGOTA_OFFSET = '-05:00';
const PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

/** `AAAA-MM-DDTHH:mm` (valor de un `datetime-local`) → instante ISO; `null` si no es una fecha válida. */
export const fromBogotaInput = (value: string): string | null => {
  if (!PATTERN.test(value)) return null;
  const date = new Date(`${value}:00${BOGOTA_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

/** Instante ISO → valor de un `datetime-local` en la hora de Bogotá; cadena vacía si no es válido. */
export const toBogotaInput = (iso: string | null | undefined): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const shifted = new Date(date.getTime() - 5 * 3_600_000);
  return shifted.toISOString().slice(0, 16);
};
