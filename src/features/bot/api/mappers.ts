import type { BotConfigSchema } from '@/shared/api';

export interface QuickReplyItem {
  id: string;
  shortcut: string;
  text: string;
}

export interface WhatsAppTemplateItem {
  id: string;
  name: string;
  content: string;
  category: string;
  status: 'approved' | 'pending' | 'rejected';
}

export interface BotConfigViewModel {
  id: string;
  version: number;
  etag?: string | undefined;

  // 1. Identidad
  botName: string;
  tone: 'formal' | 'cercano' | 'neutro';
  language: string;
  welcomeMessage: string;

  // 2. Reglas del negocio
  shippingPolicy: string;
  returnPolicy: string;
  outsideHoursMessage: string;
  businessHours: {
    enabled: boolean;
    timezone: string;
    schedule: { dayOfWeek: number; startTime: string; endTime: string }[];
  };

  // 3. Traspaso a humano
  autoHandoffEnabled: boolean;
  maxUnansweredMessages: number;
  handoffTriggers: string[];
  handoffMessage: string;

  // 4. Respuestas rápidas y plantillas
  quickReplies: QuickReplyItem[];
  whatsappTemplates: WhatsAppTemplateItem[];

  // 5. Límites y seguridad
  forbiddenTopics: string[];
  maxDiscountPercentage: number;

  updatedAt: Date;
}

export const mapBotConfigDtoToViewModel = (dto: BotConfigSchema | any): BotConfigViewModel => {
  const d = dto || {};
  return {
    id: d.id || 'bot_cfg_01',
    version: d.version ?? 1,
    etag: d.etag || 'v1',

    // 1. Identidad
    botName: d.botName || 'Asistente SalePilot',
    tone: (['formal', 'cercano', 'neutro'].includes(d.tone) ? d.tone : 'cercano') as any,
    language: d.language || 'es-CO',
    welcomeMessage: d.welcomeMessage || '¡Hola! Bienvenid@ a nuestra tienda. ¿En qué te podemos asesorar hoy?',

    // 2. Reglas del negocio
    shippingPolicy: d.shippingPolicy || 'Envíos nacionales en 2 a 4 días hábiles. Envío gratis por compras superiores a $150.000 COP.',
    returnPolicy: d.returnPolicy || 'Devoluciones sin costo adicional dentro de los primeros 30 días calendario.',
    outsideHoursMessage: d.outsideHoursMessage || 'En este momento estamos fuera de horario comercial. Déjanos tu mensaje y te responderemos a primera hora.',
    businessHours: {
      enabled: d.businessHours?.enabled ?? true,
      timezone: d.businessHours?.timezone || 'America/Bogota',
      schedule: d.businessHours?.schedule || [
        { dayOfWeek: 1, startTime: '08:00', endTime: '18:00' },
        { dayOfWeek: 2, startTime: '08:00', endTime: '18:00' },
        { dayOfWeek: 3, startTime: '08:00', endTime: '18:00' },
        { dayOfWeek: 4, startTime: '08:00', endTime: '18:00' },
        { dayOfWeek: 5, startTime: '08:00', endTime: '18:00' },
        { dayOfWeek: 6, startTime: '09:00', endTime: '14:00' },
      ],
    },

    // 3. Traspaso a humano
    autoHandoffEnabled: d.autoHandoffEnabled ?? true,
    maxUnansweredMessages: d.maxUnansweredMessages ?? 3,
    handoffTriggers: d.handoffTriggers || ['asesor', 'humano', 'queja', 'reclamo', 'hablar con persona'],
    handoffMessage: d.defaultFallbackMessage || d.handoffMessage || 'Un asesor humano continuará con tu atención en breve.',

    // 4. Respuestas rápidas y plantillas
    quickReplies: d.quickReplies || [
      { id: 'qr_1', shortcut: '/precio', text: 'Nuestros precios varían según la referencia. ¿Buscas alguna categoría en especial?' },
      { id: 'qr_2', shortcut: '/envios', text: 'Realizamos envíos a todo el territorio nacional de Colombia en 2-4 días hábiles.' },
    ],
    whatsappTemplates: d.whatsappTemplates || [
      { id: 'tmpl_1', name: 'confirmacion_pedido_v1', content: 'Hola {{1}}, confirmamos tu pedido {{2}} por valor de {{3}}.', category: 'UTILITY', status: 'approved' },
      { id: 'tmpl_2', name: 'seguimiento_envio', content: 'Tu pedido {{1}} ha sido despachado con la guía {{2}} de {{3}}.', category: 'UTILITY', status: 'approved' },
      { id: 'tmpl_3', name: 'oferta_temporada', content: '¡Hola {{1}}! Tenemos un descuento especial del {{2}}% en nuestra nueva colección.', category: 'MARKETING', status: 'pending' },
    ],

    // 5. Límites y seguridad
    forbiddenTopics: d.forbiddenTopics || ['política', 'religión', 'soporte técnico de terceros', 'temas personales'],
    maxDiscountPercentage: d.maxDiscountPercentage ?? 15,

    updatedAt: d.updatedAt ? new Date(d.updatedAt) : new Date(),
  };
};
