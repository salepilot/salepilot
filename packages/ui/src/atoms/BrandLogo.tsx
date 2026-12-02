interface BrandLogoProps {
  variant: 'full' | 'mark';
  className: string;
  alt?: string;
}

const LOGO_SOURCES = {
  full: {
    light: '/assets/brand/salepilot-full-light.png',
    dark: '/assets/brand/salepilot-full-dark.png',
  },
  mark: {
    light: '/assets/brand/salepilot-mark-light.png',
    dark: '/assets/brand/salepilot-mark-dark.png',
  },
} as const;

export const BrandLogo = ({ variant, className, alt = '' }: BrandLogoProps) => (
  <span
    className={`inline-flex shrink-0 ${className}`}
    role={alt ? 'img' : undefined}
    aria-label={alt || undefined}
    aria-hidden={alt ? undefined : 'true'}
  >
    <img
      src={LOGO_SOURCES[variant].light}
      alt=""
      aria-hidden="true"
      className="h-full w-full object-contain dark:hidden"
    />
    <img
      src={LOGO_SOURCES[variant].dark}
      alt=""
      aria-hidden="true"
      className="hidden h-full w-full object-contain dark:block"
    />
  </span>
);
