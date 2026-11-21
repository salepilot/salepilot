/** Bogotá no tiene horario de verano: mediodía en UTC-5 evita el desfase de día sin importar la zona del navegador. */
const BOGOTA_NOON_SUFFIX = 'T12:00:00-05:00';

/** Convierte la clave `YYYY-MM-DD` del servidor en la fecha de mediodía de Bogotá. */
export const dateKeyToBogotaDate = (dateKey: string): Date => new Date(`${dateKey}${BOGOTA_NOON_SUFFIX}`);
