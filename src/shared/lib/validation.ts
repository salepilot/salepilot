import { z } from 'zod';

export const botConfigSchema = z.object({
  welcomeMessage: z.string().min(3, 'El mensaje de bienvenida debe tener al menos 3 caracteres').max(300, 'Máximo 300 caracteres'),
  aiTone: z.enum(['formal', 'casual', 'empático', 'ventas']).default('ventas'),
  autoReplyEnabled: z.boolean().default(true),
});

export const leadSchema = z.object({
  name: z.string().min(2, 'El nombre es obligatorio'),
  phone: z.string().min(7, 'Número de teléfono inválido'),
  channel: z.enum(['WhatsApp', 'Instagram', 'Web']),
  notes: z.string().optional(),
});

export const loginSchema = z.object({
  email: z.string().email('Correo electrónico inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});

export const registerSchema = z.object({
  businessName: z.string().min(2, 'El nombre del negocio es obligatorio'),
  email: z.string().email('Correo electrónico inválido'),
  password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
});

export const teamMemberSchema = z.object({
  name: z.string().min(2, 'El nombre es obligatorio'),
  email: z.string().email('Correo electrónico inválido'),
  role: z.enum(['admin', 'manager', 'viewer']),
});

export const upgradePlanSchema = z.object({
  plan: z.enum(['starter', 'pro', 'business']),
});

export type BotConfigInput = z.infer<typeof botConfigSchema>;
export type LeadInput = z.infer<typeof leadSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type TeamMemberInput = z.infer<typeof teamMemberSchema>;
