import { panelPath } from '@/shared/navigation';
import { BOT_CONFIG_PATH } from '../api/bot.constants';
import { BOT_EDITOR_TASK_PARAM } from '../model/botEditorTasks.constants';
import { BOT_FIELD_TAB, type BotFieldKey } from '../model/botFields.constants';

export { BOT_CONFIG_PATH };

/** Enlace directo a una tarea de la configuración (la tarea abierta vive en la dirección). */
export const botConfigTabPath = (task: string): string => `${BOT_CONFIG_PATH}?${BOT_EDITOR_TASK_PARAM}=${task}`;

/** Enlace a la tarea que decide un campo (lo usa la prueba al editar un mensaje). */
export const botConfigFieldPath = (field: BotFieldKey): string => botConfigTabPath(BOT_FIELD_TAB[field]);

export const CHANNELS_PATH = panelPath.channels();

/** Desde cuántos canales tiene sentido elegir la densidad de la cuadrícula (PROPUESTA ajustable). */
export const CHANNELS_VIEW_TOGGLE_MIN = 3;
