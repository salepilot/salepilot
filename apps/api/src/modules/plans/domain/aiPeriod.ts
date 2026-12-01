/** Fecha civil de Bogotá (UTC-5 todo el año, sin horario de verano). */
const BOGOTA_OFFSET_HOURS = 5;

const shifted = (now: Date): Date => new Date(now.getTime() - BOGOTA_OFFSET_HOURS * 3_600_000);

/** Mes del cupo `ai_tokens` (`AAAA-MM`, mes de Bogotá): el consumo se reinicia el día 1 a las 00:00 de Bogotá. */
export const aiPeriodOf = (now: Date): string => {
  const local = shifted(now);
  return `${local.getUTCFullYear()}-${String(local.getUTCMonth() + 1).padStart(2, '0')}`;
};

/** Instante (UTC) en que empieza el mes siguiente en Bogotá: cuando se reinicia el cupo. */
export const aiNextResetOf = (now: Date): Date => {
  const local = shifted(now);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() + 1, 1, BOGOTA_OFFSET_HOURS));
};
