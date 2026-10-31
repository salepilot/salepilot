import { panelPath } from '@/shared/navigation';
/** Mensaje de desarrollo cuando la API de canales responde sin cuerpo (no se muestra al público). */
export const EMPTY_CHANNELS_ERROR = 'empty_channels';
export const EMPTY_STATUS_ERROR = 'empty_bot_status';
export const EMPTY_METRICS_ERROR = 'empty_bot_metrics';

/** Rutas del workspace del bot (ficha de configuración y prueba). */
export const BOT_CONFIG_PATH = panelPath.botConfig();
export const BOT_TEST_PATH = panelPath.botTest();
/** Error de programación: el workspace del bot se usó fuera de su proveedor. */
export const BOT_WORKSPACE_CONTEXT_ERROR = 'bot_workspace_context';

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

/** Roles que pueden modificar la configuración del bot (el servidor valida). */
export const EDIT_ROLES = ['owner', 'admin'] as const;

/** Pestañas del formulario (identificadores, no texto visible). */
export const BOT_TABS = { identity: 'identity', rules: 'rules', handoff: 'handoff', replies: 'replies', guardrails: 'guardrails' } as const;

/** Parámetro de la dirección que lleva la pestaña activa (compartible y sobrevive a la recarga). */
export const BOT_TAB_PARAM = 'tab';

/** Mensaje inicial del simulador. */
export const SIMULATOR_WELCOME_ID = 'init_welcome';
export const SIMULATOR_TYPING_DELAY_MS = 600;

export const BOT_PATH = panelPath.bot();

export const EMPTY_SIMULATION_ERROR = 'empty_bot_simulation';
export const HTTP_PAYMENT_REQUIRED = 402;
export const SOURCES_LOCALE = 'es-CO';
export const SOURCES_LIST_OPTIONS = { style: 'long', type: 'conjunction' } as const;

/** Elementos que pueden recibir el foco al saltar desde el chat a un campo del formulario. */
export const FOCUSABLE_SELECTOR = 'textarea:not([disabled]), input:not([disabled]), select:not([disabled]), button:not([disabled])';

/** Función del plan que habilita el simulador con IA (el servidor decide y cobra el consumo). */
export const AI_SIMULATOR_FEATURE = 'bot.simulator.ai';
