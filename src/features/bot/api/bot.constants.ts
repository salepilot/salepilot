/** Mensaje de desarrollo cuando la API de canales responde sin cuerpo (no se muestra al público). */
export const EMPTY_CHANNELS_ERROR = 'empty_channels';

export const BOT_TONES = ['formal', 'cercano', 'neutro'] as const;

/** Valores neutros cuando el servidor no envía el dato (no son textos ni promesas comerciales). */
export const DEFAULT_TONE = 'neutro' as const;
export const DEFAULT_LANGUAGE = 'es-CO';
export const DEFAULT_TIMEZONE = 'America/Bogota';
export const DEFAULT_MAX_UNANSWERED = 3;
export const INITIAL_VERSION = 1;

export const CONFLICT_ERROR_NAME = 'BotConfigConflictError';
export const EMPTY_CONFIG_ERROR = 'empty_bot_config';
export const HTTP_CONFLICT = 409;
export const IF_MATCH_PREFIX = 'v';
