import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

export const PROMO_PLAN_IDS = ['plan_pro', 'plan_business'] as const;
export type PromoPlanId = (typeof PROMO_PLAN_IDS)[number];
export const LIFECYCLES = ['scheduled', 'running', 'ended', 'inactive'] as const;
export type Lifecycle = (typeof LIFECYCLES)[number];

export const promotionSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  percentOff: z.number().int(),
  planIds: z.array(z.enum(PROMO_PLAN_IDS)),
  startsAt: z.string(),
  endsAt: z.string(),
  active: z.boolean(),
  status: z.enum(LIFECYCLES),
  version: z.number().int().min(1),
  updatedAt: z.string(),
});
export type Promotion = z.infer<typeof promotionSchema>;

export interface PromotionInput {
  name: string;
  percentOff: number;
  planIds: PromoPlanId[];
  startsAt: string;
  endsAt: string;
  active: boolean;
  reason: string;
}

const listSchema = z.object({ items: z.array(promotionSchema) });

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

export const fetchPromotions = async (signal: AbortSignal): Promise<Promotion[]> => {
  const { data, response } = await cpClient.GET('/cp/promotions', { signal });
  const parsed = listSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data.items;
};

export const createPromotion = async (input: PromotionInput, idempotencyKey: string): Promise<Promotion> => {
  const { data, response } = await cpClient.POST('/cp/promotions', { params: { header: { 'Idempotency-Key': idempotencyKey } }, body: input });
  const parsed = promotionSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const updatePromotion = async (id: string, version: number, input: PromotionInput, idempotencyKey: string): Promise<Promotion> => {
  const { data, response } = await cpClient.PUT('/cp/promotions/{promotionId}', {
    params: { path: { promotionId: id }, header: { 'If-Match': `"${version}"`, 'Idempotency-Key': idempotencyKey } },
    body: input,
  });
  const parsed = promotionSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
