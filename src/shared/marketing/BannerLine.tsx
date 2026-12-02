import { EXTERNAL_LINK_PROPS } from './banner.constants';
import type { LandingBanner } from './useLandingContent';

const TONE_CLASS: Record<LandingBanner['tone'], string> = {
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info-text)]',
  promo: 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]',
  warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning-text)]',
};

/**
 * Un aviso del Control Plane: texto plano (React lo escapa) y un enlace opcional. Un enlace externo abre en otra pestaña
 * sin pasar la referencia de esta. El texto del aviso es la región viva; el enlace queda fuera.
 */
export const BannerLine = ({ banner, className = '' }: { banner: LandingBanner; className?: string }) => {
  const external = banner.linkUrl !== null && !banner.linkUrl.startsWith('/');
  return (
    <div className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2 text-center text-xs font-semibold sm:text-sm ${TONE_CLASS[banner.tone]} ${className}`}>
      <p>{banner.message}</p>
      {banner.linkUrl !== null && banner.linkLabel !== null ? (
        <a
          href={banner.linkUrl}
          {...(external ? EXTERNAL_LINK_PROPS : {})}
          className="inline-flex min-h-6 items-center rounded font-bold underline underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
        >
          {banner.linkLabel}
        </a>
      ) : null}
    </div>
  );
};
