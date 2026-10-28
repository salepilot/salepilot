import { z } from 'zod';

export const botConfigValidationSchema = z.object({
  botName: z.string().min(2, 'El nombre debe tener al menos 2 caracteres').max(50, 'El nombre no debe superar 50 caracteres'),
  tone: z.enum(['formal', 'cercano', 'neutro'], {
    message: 'Selecciona un tono para el bot',
  }),
  language: z.string().min(2, 'Selecciona un idioma válido'),
  welcomeMessage: z.string().min(5, 'El mensaje de bienvenida debe tener al menos 5 caracteres').max(300, 'El mensaje no debe superar 300 caracteres'),
  
  shippingPolicy: z.string().max(500, 'La política de envío no debe superar 500 caracteres'),
  returnPolicy: z.string().max(500, 'La política de devoluciones no debe superar 500 caracteres'),
  businessHours: z.object({
    enabled: z.boolean(),
    timezone: z.string().min(1, 'Selecciona una zona horaria'),
    schedule: z.array(z.object({ dayOfWeek: z.number().int().min(0).max(6), startTime: z.string(), endTime: z.string() })),
  }),
  outsideHoursMessage: z.string().max(300, 'El mensaje fuera de horario no debe superar 300 caracteres'),
  
  autoHandoffEnabled: z.boolean(),
  maxUnansweredMessages: z.number().min(1, 'Mínimo 1 intento').max(10, 'Máximo 10 intentos'),
  handoffTriggers: z.array(z.string()).min(1, 'Agrega al menos un disparador de traspaso'),
  handoffMessage: z.string().min(5, 'El mensaje de traspaso debe tener al menos 5 caracteres').max(300, 'El mensaje no debe superar 300 caracteres'),
  
  quickReplies: z.array(z.object({
    id: z.string(),
    shortcut: z.string().startsWith('/', 'El atajo debe iniciar con /'),
    text: z.string().min(2, 'Texto requerido'),
  })),
  
  whatsappTemplates: z.array(z.object({
    id: z.string(),
    name: z.string(),
    content: z.string(),
    category: z.string(),
    status: z.enum(['approved', 'pending', 'rejected']),
  })),
  
  forbiddenTopics: z.array(z.string()),
  maxDiscountPercentage: z.number().min(0, 'El descuento no puede ser negativo').max(100, 'El descuento máximo es 100%'),
});

export type BotConfigFormValues = z.infer<typeof botConfigValidationSchema>;
