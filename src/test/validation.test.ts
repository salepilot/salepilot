import { describe, it, expect } from 'vitest';
import { botConfigSchema, leadSchema, loginSchema } from '@/shared/lib/validation';

describe('Zod Validation Schemas', () => {
  it('validates correct bot config', () => {
    const result = botConfigSchema.safeParse({
      welcomeMessage: '¡Hola! Bienvenido a nuestra tienda de WhatsApp.',
      aiTone: 'ventas',
      autoReplyEnabled: true,
    });
    expect(result.success).toBe(true);
  });

  it('rejects short bot welcome message', () => {
    const result = botConfigSchema.safeParse({
      welcomeMessage: 'Hi',
      aiTone: 'ventas',
      autoReplyEnabled: true,
    });
    expect(result.success).toBe(false);
  });

  it('validates correct lead input', () => {
    const result = leadSchema.safeParse({
      name: 'Carlos Ruiz',
      phone: '+573001234567',
      channel: 'WhatsApp',
      notes: 'Interesado en plan Pro',
    });
    expect(result.success).toBe(true);
  });

  it('validates correct login credentials', () => {
    const result = loginSchema.safeParse({
      email: 'admin@salepilot.co',
      password: 'securepassword123',
    });
    expect(result.success).toBe(true);
  });
});
