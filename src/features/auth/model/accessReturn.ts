import { z } from 'zod';
import { RETURN_PARAMS } from './auth.constants';

/** Catálogo cerrado de retornos de Google; cualquier otra combinación se trata como falla general. */
const returnSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('ok'), reason: z.enum(['login', 'welcome', 'identity_linked', 'mfa_required']) }),
  z.object({ status: z.literal('new'), reason: z.literal('google_signup_required') }),
  z.object({ status: z.literal('error'), reason: z.enum(['oauth_failed', 'rate_limited']) }),
]);

export type AccessReturnOutcome = z.infer<typeof returnSchema>;

const FALLBACK: AccessReturnOutcome = { status: 'error', reason: 'oauth_failed' };

export const parseAccessReturn = (params: URLSearchParams): AccessReturnOutcome => {
  const parsed = returnSchema.safeParse({
    status: params.get(RETURN_PARAMS.status),
    reason: params.get(RETURN_PARAMS.reason),
  });
  return parsed.success ? parsed.data : FALLBACK;
};
