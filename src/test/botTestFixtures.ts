import { botConfigFixture } from '@/mocks/fixtures/botConfig';
import { mapBotConfigDtoToViewModel } from '@/features/bot/api/mappers';

/** Configuración del mock convertida al modelo del formulario para las pruebas de UI. */
export const botConfigViewModel = mapBotConfigDtoToViewModel(botConfigFixture);

export const BOTS_TABS_FOR_TEST = [
  { id: 'identity', label: /identidad/i },
  { id: 'rules', label: /reglas del negocio/i },
  { id: 'handoff', label: /traspaso a una persona/i },
  { id: 'replies', label: /respuestas y plantillas/i },
  { id: 'guardrails', label: /límites/i },
] as const;
