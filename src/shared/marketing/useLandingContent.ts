import { useEffect, useState } from 'react';
import { z } from 'zod';
import { apiClient } from '@/shared/api';

export const LANDING_PROMOTION_PLAN_IDS = ['plan_pro', 'plan_business'] as const;

/**
 * Avisos y promociones vigentes que fija el Control Plane. Todo input externo se valida con Zod: un aviso mal formado se
 * descarta (nunca rompe la página) y un enlace que no sea `https://` o una ruta interna se ignora.
 */
const linkSchema = z
  .string()
  .max(300)
  .refine((value) => (value.startsWith('/') ? !value.startsWith('//') : /^https:\/\/[^\s]+$/.test(value)));

const bannerSchema = z.object({
  id: z.string().min(1),
  placement: z.enum(['top_bar', 'pricing']),
  message: z.string().min(1).max(200),
  linkLabel: z.string().max(60).nullable(),
  linkUrl: linkSchema.nullable(),
  tone: z.enum(['info', 'promo', 'warning']),
});
export type LandingBanner = z.infer<typeof bannerSchema>;

const promotionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  percentOff: z.number().int().min(1).max(90),
  planIds: z.array(z.enum(LANDING_PROMOTION_PLAN_IDS)).min(1).max(2),
  endsAt: z.string().datetime(),
});
export type LandingPromotion = z.infer<typeof promotionSchema>;

export interface LandingContent {
  banners: LandingBanner[];
  promotions: LandingPromotion[];
}

export interface LandingContentState {
  /** `null` mientras carga o si falló. */
  data: LandingContent | null;
  isError: boolean;
}

/** Una sola petición por carga de la página, compartida por todos los lugares que muestran avisos (sin librería de caché: la landing no la necesita). */
let pending: Promise<LandingContent> | null = null;
const load = (): Promise<LandingContent> => {
  pending ??= apiClient.GET('/public/landing').then(({ data }) => {
    const rawBanners: unknown[] = data && Array.isArray(data.banners) ? data.banners : [];
    const rawPromotions: unknown[] = data && Array.isArray(data.promotions) ? data.promotions : [];
    const banners = rawBanners.flatMap((item) => {
      const parsed = bannerSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
    const promotions = rawPromotions.flatMap((item) => {
      const parsed = promotionSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
    return { banners, promotions };
  });
  // Un fallo no se recuerda: la próxima vez que se monte, se vuelve a intentar.
  pending.catch(() => {
    pending = null;
  });
  return pending;
};

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; content: LandingContent };

export const useLandingContent = (): LandingContentState => {
  const [state, setState] = useState<State>({ status: 'loading' });
  useEffect(() => {
    let active = true;
    load().then(
      (content) => active && setState({ status: 'ready', content }),
      () => active && setState({ status: 'error' }),
    );
    return () => {
      active = false;
    };
  }, []);
  return {
    data: state.status === 'ready' ? state.content : null,
    isError: state.status === 'error',
  };
};

export const useLandingBanners = (placement: LandingBanner['placement']): { data: LandingBanner[] | null; isError: boolean } => {
  const content = useLandingContent();
  return {
    data: content.data?.banners.filter((banner) => banner.placement === placement) ?? null,
    isError: content.isError,
  };
};
