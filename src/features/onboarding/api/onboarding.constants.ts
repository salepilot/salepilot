import { PANEL_PATHS } from '@/app/router/paths';
import type { TranslationKey } from '@/shared/i18n/types';

/** Mensaje técnico interno (la UI usa el catálogo i18n). */
export const EMPTY_ONBOARDING_ERROR = 'Respuesta vacía del servidor (activación)';

export const ONBOARDING_EVENTS = { stepCompleted: 'onboarding_step_completed', activationReached: 'activation_reached' } as const;

interface StepGuide {
  link: string;
  description: TranslationKey;
  why: TranslationKey;
}

/** Textos de apoyo y destino de cada paso conocido; el nombre y el estado del paso los entrega el servidor. */
export const STEP_GUIDES: Record<string, StepGuide> = {
  connect_channel: { link: `/${PANEL_PATHS.channels}`, description: 'onboarding.steps.connect_channel.description', why: 'onboarding.steps.connect_channel.why' },
  sync_catalog: { link: `/${PANEL_PATHS.catalog}`, description: 'onboarding.steps.sync_catalog.description', why: 'onboarding.steps.sync_catalog.why' },
  configure_bot: { link: `/${PANEL_PATHS.bot}`, description: 'onboarding.steps.configure_bot.description', why: 'onboarding.steps.configure_bot.why' },
  test_simulator: { link: `/${PANEL_PATHS.botConfig}`, description: 'onboarding.steps.test_simulator.description', why: 'onboarding.steps.test_simulator.why' },
  invite_team: { link: `/${PANEL_PATHS.team}`, description: 'onboarding.steps.invite_team.description', why: 'onboarding.steps.invite_team.why' },
  first_conversation: { link: `/${PANEL_PATHS.conversations}`, description: 'onboarding.steps.first_conversation.description', why: 'onboarding.steps.first_conversation.why' },
};

export const FALLBACK_STEP_GUIDE: StepGuide = {
  link: PANEL_PATHS.root,
  description: 'onboarding.steps.fallback.description',
  why: 'onboarding.steps.fallback.why',
};

/** Longitud máxima de «qué vendes» (contrato 0.2, D16). */
export const SELLS_MAX_LENGTH = 120;

/** Valores del selector «¿Ya vendes por WhatsApp o redes?». La cadena vacía es «prefiero no responder». */
export const ALREADY_SELLING = { unanswered: '', yes: 'yes', no: 'no' } as const;

/** Ruta de la guía de activación a la que lleva la bienvenida. */
export const ACTIVATION_GUIDE_PATH = `/${PANEL_PATHS.onboarding}`;

/** Roles que pueden ver y seguir la guía de configuración (los endpoints de progreso son de owner y admin). */
export const SETUP_GUIDE_ROLES = ['owner', 'admin'] as const;

/** Destino de quien ya terminó el onboarding y vuelve a /bienvenida. */
export const DASHBOARD_PATH = `/${PANEL_PATHS.dashboard}`;
