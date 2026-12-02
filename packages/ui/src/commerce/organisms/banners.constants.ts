import { storePath } from '../../navigation/storePaths';
import type { StoreBannerTarget } from '../../storefront-theme/appearance.constants';

/** Dirección interna a la que lleva el botón de un banner; el destino es curado, nunca una URL externa. */
export const bannerHref = (target: StoreBannerTarget): string =>
  target === 'catalog' ? storePath.search() : storePath.policy(target);
