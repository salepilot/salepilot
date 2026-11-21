import type { TranslationKey } from '@/shared/i18n/types';

export interface ScheduleInterval {
  dayOfWeek: number;
  startTime: string;
  endTime: string;
}

export interface ScheduleException {
  id: string;
  /** Fecha local en formato YYYY-MM-DD. */
  date: string;
  closed: boolean;
  startTime: string | null;
  endTime: string | null;
  label: string | null;
}

export type HandoffChannel = 'whatsapp' | 'instagram' | 'messenger' | 'webchat';

export interface HandoffChannelHours {
  channel: HandoffChannel;
  enabled: boolean;
  timezone: string;
  schedule: ScheduleInterval[];
  exceptions: ScheduleException[];
}

export const HANDOFF_CHANNELS: readonly { value: HandoffChannel; label: TranslationKey }[] = [
  { value: 'whatsapp', label: 'botOverview.channelWhatsapp' },
  { value: 'instagram', label: 'botOverview.channelInstagram' },
  { value: 'messenger', label: 'botOverview.channelMessenger' },
  { value: 'webchat', label: 'botOverview.channelWebChat' },
];

export const BOT_LANGUAGES: readonly { value: string; label: TranslationKey }[] = [
  { value: 'es-CO', label: 'botForm.identity.langCo' },
  { value: 'es-MX', label: 'botForm.identity.langMx' },
  { value: 'es-ES', label: 'botForm.identity.langEs' },
];

/** Etiqueta del catálogo para un valor técnico (idioma o zona); `undefined` si no está en la lista. */
export const findOptionLabel = (options: readonly { value: string; label: TranslationKey }[], value: string): TranslationKey | undefined =>
  options.find((option) => option.value === value)?.label;

export const BOT_TIMEZONES: readonly { value: string; label: TranslationKey }[] = [
  { value: 'America/Bogota', label: 'botForm.rules.tzBogota' },
  { value: 'America/Mexico_City', label: 'botForm.rules.tzMexico' },
  { value: 'Europe/Madrid', label: 'botForm.rules.tzMadrid' },
];

export const WEEK_DAYS: readonly { value: number; label: TranslationKey; short: TranslationKey }[] = [
  { value: 1, label: 'botForm.rules.days.mon', short: 'botForm.rules.days.monShort' },
  { value: 2, label: 'botForm.rules.days.tue', short: 'botForm.rules.days.tueShort' },
  { value: 3, label: 'botForm.rules.days.wed', short: 'botForm.rules.days.wedShort' },
  { value: 4, label: 'botForm.rules.days.thu', short: 'botForm.rules.days.thuShort' },
  { value: 5, label: 'botForm.rules.days.fri', short: 'botForm.rules.days.friShort' },
  { value: 6, label: 'botForm.rules.days.sat', short: 'botForm.rules.days.satShort' },
  { value: 0, label: 'botForm.rules.days.sun', short: 'botForm.rules.days.sunShort' },
];

export const DEFAULT_START_TIME = '08:00';
export const DEFAULT_END_TIME = '18:00';
