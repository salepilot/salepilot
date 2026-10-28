/** Lee estado HTTP y código de un error desconocido (ApiError o el cuerpo de error de la API). */
export const readErrorInfo = (error: unknown): { status?: number; code?: string } => {
  if (typeof error !== 'object' || error === null) return {};
  const info: { status?: number; code?: string } = {};
  if ('status' in error && typeof error.status === 'number') info.status = error.status;
  if ('code' in error && typeof error.code === 'string') info.code = error.code;
  return info;
};
