import { HttpResponse } from 'msw';
import { z } from 'zod';
import { BookingError } from './domain';

/** Respuesta de error con la forma de `ApiError`. */
export const apiError = (status: number, code: string, message: string, details?: Record<string, unknown>): Response =>
  HttpResponse.json({ code, message, requestId: `req_${status}`, ...(details ? { details } : {}) }, { status });

export const notFoundError = (what: string): Response => apiError(404, 'not_found', `${what} no encontrado.`);

/** Ejecuta una operación de negocio y convierte sus errores en respuestas de la API. */
export const guarded = (run: () => Response): Response => {
  try {
    return run();
  } catch (error) {
    if (error instanceof BookingError) return apiError(error.status, error.code, error.message, error.details);
    throw error;
  }
};

export const validationError = (fields: string[]): Response =>
  apiError(422, 'validation_error', 'Revisa los campos de la solicitud.', { fields });

/** Lee y valida el cuerpo JSON; devuelve la respuesta 422 si no cumple. */
export const parseBody = async <T extends z.ZodType>(request: Request, schema: T): Promise<{ data: z.infer<T> } | { response: Response }> => {
  const raw: unknown = await request.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { data: parsed.data };
  return { response: validationError(parsed.error.issues.map((issue) => issue.path.join('.') || 'body')) };
};

export const customerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().regex(/^\+[1-9]\d{7,14}$/),
  email: z.string().email().nullable().optional(),
});

export const recurrenceSchema = z.object({
  frequency: z.enum(['weekly', 'biweekly']),
  occurrences: z.number().int().min(2).max(12),
});

export const isoInstant = z.string().refine((value) => !Number.isNaN(Date.parse(value)), 'Fecha y hora inválidas');
export const notesSchema = z.string().trim().max(300).nullable().optional();

/** Lugar de un evento (mismos límites que el contrato). */
export const venueSchema = z
  .object({ address: z.string().trim().min(5).max(200), city: z.string().trim().min(2).max(80), reference: z.string().trim().max(120).nullable().optional() })
  .strict()
  .nullable()
  .optional();
export const calendarDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
