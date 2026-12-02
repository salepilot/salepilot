import { useEffect, useState } from 'react';
import { z } from 'zod';
import { apiClient } from '@/shared/api';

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

export interface LandingBanners {
  /** `null` mientras carga o si falló. */
  data: LandingBanner[] | null;
  isError: boolean;
}

/** Una sola petición por carga de la página, compartida por todos los lugares que muestran avisos (sin librería de caché: la landing no la necesita). */
let pending: Promise<LandingBanner[]> | null = null;
const load = (): Promise<LandingBanner[]> => {
  pending ??= apiClient.GET('/public/landing').then(({ data }) => {
    const items: unknown[] = data && Array.isArray(data.banners) ? data.banners : [];
    return items.flatMap((item) => {
      const parsed = bannerSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    });
  });
  // Un fallo no se recuerda: la próxima vez que se monte, se vuelve a intentar.
  pending.catch(() => {
    pending = null;
  });
  return pending;
};

type State = { status: 'loading' } | { status: 'error' } | { status: 'ready'; banners: LandingBanner[] };

export const useLandingBanners = (placement: LandingBanner['placement']): LandingBanners => {
  const [state, setState] = useState<State>({ status: 'loading' });
  useEffect(() => {
    let active = true;
    load().then(
      (banners) => active && setState({ status: 'ready', banners }),
      () => active && setState({ status: 'error' }),
    );
    return () => {
      active = false;
    };
  }, []);
  return {
    data: state.status === 'ready' ? state.banners.filter((banner) => banner.placement === placement) : null,
    isError: state.status === 'error',
  };
};
