import { panelPath } from '@/shared/navigation';
import { BOT_TAB_PARAM } from '../api/bot.constants';
/** Rutas a las que enlaza el resumen del bot (identificadores, no texto visible). */
export const BOT_CONFIG_PATH = panelPath.botConfig();
/** Enlace directo a una pestaña de la configuración (la pestaña vive en la dirección). */
export const botConfigTabPath = (tab: string): string => `${BOT_CONFIG_PATH}?${BOT_TAB_PARAM}=${tab}`;
export const CHANNELS_PATH = panelPath.channels();
