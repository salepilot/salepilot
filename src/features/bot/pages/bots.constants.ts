import { panelPath } from '@/shared/navigation';
import { BOT_CONFIG_PATH, BOT_TEST_PATH, BOT_TAB_PARAM } from '../api/bot.constants';
import { BOT_FIELD_TAB, BOT_FOCUS_PARAM, type BotFieldKey } from '../model/botFields.constants';

export { BOT_CONFIG_PATH, BOT_TEST_PATH };

/** Enlace directo a una pestaña de la configuración (la pestaña vive en la dirección). */
export const botConfigTabPath = (tab: string): string => `${BOT_CONFIG_PATH}?${BOT_TAB_PARAM}=${tab}`;

/** Enlace a la ficha con la pestaña y el campo que hay que enfocar (lo usa la prueba al editar un mensaje). */
export const botConfigFieldPath = (field: BotFieldKey): string =>
  `${BOT_CONFIG_PATH}?${BOT_TAB_PARAM}=${BOT_FIELD_TAB[field]}&${BOT_FOCUS_PARAM}=${field}`;

export const CHANNELS_PATH = panelPath.channels();

/** Desde cuántos canales tiene sentido elegir la densidad de la cuadrícula (PROPUESTA ajustable). */
export const CHANNELS_VIEW_TOGGLE_MIN = 3;
