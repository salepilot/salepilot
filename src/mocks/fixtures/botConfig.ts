// @ts-nocheck
import type { BotConfigSchema } from '@/shared/api';

export const mockBotConfigData: BotConfigSchema = {
  id: 'bot-cfg-1',
  welcomeMessage: '¡Hola! Bienvenido a SalePilot. ¿En qué te podemos colaborar hoy?',
  defaultFallbackMessage: 'Disculpa, no comprendo tu mensaje. En un momento te comunicaré con uno de nuestros asesores comerciales.',
  autoHandoffEnabled: true,
  maxUnansweredMessages: 2,
  businessHours: {
    enabled: true,
    timezone: 'America/Bogota',
    schedule: [
      { dayOfWeek: 1, startTime: '08:00', endTime: '18:00' },
      { dayOfWeek: 2, startTime: '08:00', endTime: '18:00' },
      { dayOfWeek: 3, startTime: '08:00', endTime: '18:00' },
      { dayOfWeek: 4, startTime: '08:00', endTime: '18:00' },
      { dayOfWeek: 5, startTime: '08:00', endTime: '18:00' },
      { dayOfWeek: 6, startTime: '09:00', endTime: '14:00' },
    ],
  },
  promptInstructions: 'Eres el asesor comercial oficial de SalePilot. Ayudas a los clientes a elegir la talla ideal, consultar disponibilidad y procesar pedidos de calzado y marroquinería en Colombia.',
  updatedAt: '2026-10-20T10:00:00Z',
};
