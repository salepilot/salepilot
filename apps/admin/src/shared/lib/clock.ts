import { BOGOTA_UTC_OFFSET_HOURS } from '@/shared/i18n/format.constants';
/** Reloj del navegador, aislado para poder usarlo en manejadores de eventos y temporizadores sin ensuciar el render. Solo para UX (cuentas atrás); el servidor decide la caducidad real. */
export const nowMs = (): number => Date.now();

/** Hoy en America/Bogota como `AAAA-MM-DD` (desfase fijo, sin horario de verano). Solo para valores por defecto de la interfaz. */
export const todayBogota = (): string => new Date(Date.now() + BOGOTA_UTC_OFFSET_HOURS * 3_600_000).toISOString().slice(0, 10);
