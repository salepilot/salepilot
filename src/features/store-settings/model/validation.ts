import { z } from 'zod';

export const storeProfileSchema = z.object({
  businessName: z.string().min(2, 'El nombre comercial debe tener al menos 2 caracteres').max(100, 'Máximo 100 caracteres'),
  description: z.string().max(300, 'Máximo 300 caracteres').optional().default(''),
  contactPhone: z.string().min(7, 'Ingresa un número telefónico válido (mínimo 7 dígitos)'),
  contactEmail: z.string().email('Ingresa un correo electrónico válido'),
  logoUrl: z.string().url('Ingresa una URL válida con protocolo https://').optional().or(z.literal('')),
});

export const storeLegalSchema = z.object({
  companyName: z.string().min(2, 'La razón social debe tener al menos 2 caracteres'),
  nit: z.string().min(5, 'Ingresa un NIT válido'),
  address: z.string().min(5, 'Ingresa una dirección fiscal completa'),
  phone: z.string().min(7, 'Ingresa un teléfono de atención al cliente'),
  supportEmail: z.string().email('Ingresa un correo de atención al cliente válido'),
  pqrChannelUrl: z.string().url('Ingresa una URL válida para el canal de PQR'),
  termsUrl: z.string().url('Ingresa una URL válida de Términos y Condiciones'),
  privacyUrl: z.string().url('Ingresa una URL válida del Aviso de Privacidad'),
  dataAuthorizationText: z.string().min(10, 'El texto de autorización de datos personales (Ley 1581) es obligatorio'),
});

export const storePoliciesSchema = z.object({
  shipping: z.string().min(10, 'La política de envíos debe tener al menos 10 caracteres'),
  returns: z.string().min(10, 'La política de devoluciones debe tener al menos 10 caracteres'),
  warranty: z.string().min(10, 'La política de garantía debe tener al menos 10 caracteres'),
  rightOfWithdrawal: z.string().min(10, 'El procedimiento de retracto (Ley 1480 / 2439) es obligatorio'),
  paymentReversal: z.string().optional().default(''),
});

const hexRegex = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/;

export const storeThemeSchema = z.object({
  primaryColor: z.string().regex(hexRegex, 'Ingresa un color hexadecimal válido (ej: #0f172a)'),
  accentColor: z.string().regex(hexRegex, 'Ingresa un color hexadecimal válido (ej: #2563eb)'),
  typography: z.enum(['system', 'inter', 'roboto', 'poppins']),
  logoUrl: z.string().url('URL de logo inválida').optional().or(z.literal('')),
});

const subdomainRegex = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const storeDomainSchema = z.object({
  subdomain: z
    .string()
    .min(3, 'El subdominio debe tener al menos 3 caracteres')
    .max(30, 'Máximo 30 caracteres')
    .regex(subdomainRegex, 'Solo letras minúsculas, números y guiones intermedios'),
  customDomain: z
    .string()
    .regex(/^([a-z0-9]+(-[a-z0-9]+)*\.)+[a-z]{2,}$/i, 'Ingresa un dominio válido (ej: mitienda.com)')
    .optional()
    .or(z.literal('')),
});

export const deliveryMethodSchema = z.object({
  id: z.string(),
  name: z.string().min(2, 'El nombre del método es obligatorio'),
  costCop: z.number().min(0, 'El costo no puede ser negativo'),
  deliveryTimeDays: z.string().min(2, 'El plazo de entrega es obligatorio'),
  enabled: z.boolean(),
  coverageDepartments: z.array(z.string()),
  coverageMunicipalities: z.array(z.string()),
});

export const storeDeliverySchema = z.object({
  methods: z.array(deliveryMethodSchema),
});

export const paymentMethodSchema = z.object({
  id: z.string(),
  type: z.enum(['hosted_redirect', 'cash_on_delivery', 'bank_transfer', 'cash_voucher']),
  name: z.string().min(2, 'El nombre es obligatorio'),
  enabled: z.boolean(),
  instructions: z.string().optional(),
});

export const storePaymentsSchema = z.object({
  methods: z.array(paymentMethodSchema),
});

export const storeAssistantSchema = z.object({
  enabled: z.boolean(),
  greeting: z.string().max(200, 'Máximo 200 caracteres').optional().default(''),
  personality: z.enum(['formal', 'friendly', 'minimal']),
});
