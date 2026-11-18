/** Códigos estables de B1. El catálogo completo y único llega en B2. */
export const ERROR_CODES = {
  validation: 'validation_error',
  notFound: 'not_found',
  unavailable: 'service_unavailable',
  internal: 'internal_error',
} as const;

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  requestId: string;
}

/** Error esperado de la aplicación: su mensaje ya es apto para la persona usuaria. */
export class AppError extends Error {
  readonly statusCode: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(statusCode: number, code: string, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

const GENERIC_MESSAGES = {
  validation: 'La solicitud no es válida.',
  notFound: 'No encontramos lo que buscas.',
  unavailable: 'El servicio no está disponible por ahora.',
  internal: 'Ocurrió un error inesperado. Inténtalo de nuevo.',
} as const;

const isClientErrorStatus = (error: unknown): boolean => {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const status: unknown = Reflect.get(error, 'statusCode');
  return typeof status === 'number' && status >= 400 && status < 500;
};

/**
 * Convierte cualquier excepción en el cuerpo `ApiError` del contrato.
 * Nunca devuelve el mensaje crudo de una excepción que no sea `AppError`.
 */
export const toApiError = (error: unknown, requestId: string): { statusCode: number; body: ApiErrorBody } => {
  if (error instanceof AppError) {
    return {
      statusCode: error.statusCode,
      body: { code: error.code, message: error.message, details: error.details, requestId },
    };
  }

  // Validación de esquema, JSON mal formado, cuerpo demasiado grande y otros 4xx propios de Fastify.
  const isValidation = typeof error === 'object' && error !== null && 'validation' in error;
  if (isValidation || isClientErrorStatus(error)) {
    const status = isValidation ? 400 : Number(Reflect.get(Object(error), 'statusCode'));
    return {
      statusCode: status,
      body: { code: ERROR_CODES.validation, message: GENERIC_MESSAGES.validation, requestId },
    };
  }

  return {
    statusCode: 500,
    body: { code: ERROR_CODES.internal, message: GENERIC_MESSAGES.internal, requestId },
  };
};

export const notFoundBody = (requestId: string): ApiErrorBody => ({
  code: ERROR_CODES.notFound,
  message: GENERIC_MESSAGES.notFound,
  requestId,
});

export const unavailableBody = (requestId: string): ApiErrorBody => ({
  code: ERROR_CODES.unavailable,
  message: GENERIC_MESSAGES.unavailable,
  requestId,
});
