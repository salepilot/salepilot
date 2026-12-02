import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

export const PLAN_IDS = ['plan_pro', 'plan_business'] as const;
export type PaidPlanId = (typeof PLAN_IDS)[number];

const planSchema = z.object({
  planId: z.enum(PLAN_IDS),
  name: z.string(),
  launchPriceCopMonth: z.number().int().nonnegative(),
  regularPriceCopMonth: z.number().int().nonnegative(),
});

export const pricingSchema = z.object({
  plans: z.array(planSchema),
  launchMonths: z.number().int().nonnegative(),
  annualDiscountPercent: z.number().int().nonnegative(),
  version: z.number().int().min(1),
  updatedAt: z.string().nullable(),
  isDefault: z.boolean(),
});
export type Pricing = z.infer<typeof pricingSchema>;

export interface PricingInput {
  plans: Array<{ planId: PaidPlanId; launchPriceCopMonth: number; regularPriceCopMonth: number }>;
  launchMonths: number;
  annualDiscountPercent: number;
  reason: string;
}

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

export const fetchPricing = async (signal: AbortSignal): Promise<Pricing> => {
  const { data, response } = await cpClient.GET('/cp/pricing', { signal });
  const parsed = pricingSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

/** Guarda con la versión que se vio (`If-Match`); otra persona los cambió antes → 409 `version_conflict`. */
export const savePricing = async (input: PricingInput, version: number, idempotencyKey: string): Promise<Pricing> => {
  const { data, response } = await cpClient.PUT('/cp/pricing', {
    params: { header: { 'If-Match': `"${version}"`, 'Idempotency-Key': idempotencyKey } },
    body: input,
  });
  const parsed = pricingSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
