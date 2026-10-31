import { botConfigFixture } from '@/mocks/fixtures/botConfig';
import { mapBotConfigDtoToViewModel } from '@/features/bot/api/mappers';

/** Configuración del mock convertida al modelo del formulario para las pruebas de UI. */
export const botConfigViewModel = mapBotConfigDtoToViewModel(botConfigFixture);

export const BOTS_TABS_FOR_TEST = [
  { id: 'identity', label: /1\. Identidad/i },
  { id: 'rules', label: /2\. Reglas del negocio/i },
  { id: 'handoff', label: /3\. Traspaso a una persona/i },
  { id: 'replies', label: /4\. Respuestas y plantillas/i },
  { id: 'guardrails', label: /5\. Límites/i },
] as const;
