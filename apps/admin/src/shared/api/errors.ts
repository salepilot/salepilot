import { z } from 'zod';
import { ApiError } from '@salepilot/ui/errors';

/** `ApiError`, `classifyError`, `getRequestId` y `retryAfterOf` viven en packages/ui, compartidos con el panel (R10-CP-06). */
export { ApiError, classifyError, getRequestId, retryAfterOf, type ErrorKind } from '@salepilot/ui/errors';

const errorBodySchema = z.object({ code: z.string().optional(), message: z.string().optional(), requestId: z.string().optional() });

/** Lee un error con el formato del contrato; nunca expone el texto crudo del servidor a la pantalla. */
export const apiErrorFromResponse = async (response: Response): Promise<ApiError> => {
  let code = 'unknown_error';
  let message = '';
  let requestId = response.headers.get('x-request-id') ?? '';
  try {
    const body = errorBodySchema.safeParse(JSON.parse(await response.clone().text()));
    if (body.success) {
      code = body.data.code ?? code;
      message = body.data.message ?? message;
      requestId = body.data.requestId ?? requestId;
    }
  } catch {
    // Cuerpo vacío o no JSON: se conserva el estado HTTP.
  }
  const retryHeader = Number.parseInt(response.headers.get('retry-after') ?? '', 10);
  return new ApiError(response.status, code, message, requestId, undefined, Number.isNaN(retryHeader) ? undefined : retryHeader);
};
