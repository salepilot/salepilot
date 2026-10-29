import { z } from 'zod';

export const registerSchema = z.object({
  companyName: z
    .string()
    .min(2, 'El nombre de la empresa debe tener al menos 2 caracteres')
    .max(100, 'El nombre de la empresa no puede superar 100 caracteres'),
  fullName: z
    .string()
    .min(2, 'El nombre completo debe tener al menos 2 caracteres')
    .max(80, 'El nombre completo no puede superar 80 caracteres'),
  email: z
    .string()
    .email('Ingresa un correo electrónico válido (ejemplo: contacto@empresa.com)'),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres')
    .regex(/[A-Za-z]/, 'La contraseña debe contener al menos una letra')
    .regex(/[0-9]/, 'La contraseña debe contener al menos un número'),
  acceptedTerms: z
    .boolean()
    .refine((val) => val === true, 'Debes aceptar los términos y condiciones para continuar'),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;
