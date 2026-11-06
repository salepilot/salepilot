import { storePath } from '@/shared/navigation';
import type { StoreBannerTarget } from '@/shared/storefront-theme';

/** Dirección interna a la que lleva el botón de un banner; el destino es curado, nunca una URL externa. */
export const bannerHref = (target: StoreBannerTarget): string =>
  target === 'catalog' ? storePath.search() : storePath.policy(target);
