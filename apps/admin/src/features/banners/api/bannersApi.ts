import { z } from 'zod';
import { ApiError, cpClient } from '@/shared/api';
import { INVALID_RESPONSE } from '@/shared/lib';

export const PLACEMENTS = ['top_bar', 'pricing'] as const;
export type Placement = (typeof PLACEMENTS)[number];
export const TONES = ['info', 'promo', 'warning'] as const;
export type Tone = (typeof TONES)[number];
export type Lifecycle = 'scheduled' | 'running' | 'ended' | 'inactive';

export const bannerSchema = z.object({
  id: z.string().min(1),
  placement: z.enum(PLACEMENTS),
  message: z.string(),
  linkLabel: z.string().nullable(),
  linkUrl: z.string().nullable(),
  tone: z.enum(TONES),
  startsAt: z.string(),
  endsAt: z.string().nullable(),
  active: z.boolean(),
  status: z.enum(['scheduled', 'running', 'ended', 'inactive']),
  version: z.number().int().min(1),
  updatedAt: z.string(),
});
export type Banner = z.infer<typeof bannerSchema>;

export interface BannerInput {
  placement: Placement;
  message: string;
  linkLabel: string | null;
  linkUrl: string | null;
  tone: Tone;
  startsAt: string;
  endsAt: string | null;
  active: boolean;
}

const listSchema = z.object({ items: z.array(bannerSchema) });

const invalid = (response: Response): ApiError =>
  new ApiError(INVALID_RESPONSE.status, INVALID_RESPONSE.code, '', response.headers.get(INVALID_RESPONSE.requestIdHeader) ?? undefined);

export const fetchBanners = async (signal: AbortSignal): Promise<Banner[]> => {
  const { data, response } = await cpClient.GET('/cp/banners', { signal });
  const parsed = listSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data.items;
};

export const createBanner = async (input: BannerInput, idempotencyKey: string): Promise<Banner> => {
  const { data, response } = await cpClient.POST('/cp/banners', { params: { header: { 'Idempotency-Key': idempotencyKey } }, body: input });
  const parsed = bannerSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};

export const updateBanner = async (id: string, version: number, input: BannerInput, idempotencyKey: string): Promise<Banner> => {
  const { data, response } = await cpClient.PUT('/cp/banners/{bannerId}', {
    params: { path: { bannerId: id }, header: { 'If-Match': `"${version}"`, 'Idempotency-Key': idempotencyKey } },
    body: input,
  });
  const parsed = bannerSchema.safeParse(data);
  if (!parsed.success) throw invalid(response);
  return parsed.data;
};
