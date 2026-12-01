import { DEFAULT_TIMEZONE } from './defaults.js';
import type { BotConfigBody, HandoffChannelHours } from './types.js';

/** Horario semanal con excepciones por fecha: el del bot, el del equipo y el de cada canal comparten esta forma. */
export interface WeeklyHours {
  enabled: boolean;
  timezone: string;
  schedule: ReadonlyArray<{ dayOfWeek: number; startTime: string; endTime: string }>;
  exceptions: ReadonlyArray<{ date: string; closed: boolean; startTime?: string | null | undefined; endTime?: string | null | undefined }>;
}

const WEEKDAYS: Readonly<Record<string, number>> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

interface LocalMoment {
  date: string;
  dayOfWeek: number;
  minutes: number;
}

const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':');
  return Number(hours) * 60 + Number(minutes);
};

/** Fecha, día de la semana y hora del instante en la zona del negocio. Una zona desconocida usa la de Bogotá, nunca rompe. */
const localMoment = (at: Date, timezone: string): LocalMoment => {
  const read = (zone: string): LocalMoment => {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(at);
    const pick = (type: string): string => parts.find((part) => part.type === type)?.value ?? '';
    return {
      date: `${pick('year')}-${pick('month')}-${pick('day')}`,
      dayOfWeek: WEEKDAYS[pick('weekday')] ?? 0,
      minutes: Number(pick('hour')) * 60 + Number(pick('minute')),
    };
  };
  try {
    return read(timezone);
  } catch {
    return read(DEFAULT_TIMEZONE);
  }
};

/**
 * ¿Está abierto en ese instante? Desactivado = siempre abierto (24/7). Una excepción de esa fecha manda sobre el horario semanal:
 * cerrada, o con su propia franja. Las franjas incluyen el inicio y excluyen el fin.
 */
export const isOpenAt = (hours: WeeklyHours, at: Date): boolean => {
  if (!hours.enabled) return true;
  const moment = localMoment(at, hours.timezone);
  const exception = hours.exceptions.find((entry) => entry.date === moment.date);
  if (exception) {
    if (exception.closed) return false;
    if (exception.startTime && exception.endTime) return moment.minutes >= toMinutes(exception.startTime) && moment.minutes < toMinutes(exception.endTime);
  }
  return hours.schedule.some((range) => range.dayOfWeek === moment.dayOfWeek && moment.minutes >= toMinutes(range.startTime) && moment.minutes < toMinutes(range.endTime));
};

/** Canal de la conversación → entrada de `handoffHours.channels` (el asistente de la tienda comparte el horario del chat web). */
const hoursChannelOf = (channel: string): HandoffChannelHours['channel'] | null => {
  if (channel === 'store_assistant') return 'webchat';
  return channel === 'whatsapp' || channel === 'instagram' || channel === 'messenger' || channel === 'webchat' ? channel : null;
};

/** ¿Hay personas del equipo para recibir un traspaso por este canal? Un horario propio activo del canal manda sobre el general. */
export const isTeamOpenAt = (config: Pick<BotConfigBody, 'handoffHours'>, channel: string, at: Date): boolean => {
  const own = config.handoffHours.channels.find((entry) => entry.channel === hoursChannelOf(channel) && entry.enabled);
  return isOpenAt(own ?? config.handoffHours, at);
};

/** ¿Atiende el bot en este instante? */
export const isBotOpenAt = (config: Pick<BotConfigBody, 'businessHours'>, at: Date): boolean => isOpenAt(config.businessHours, at);
