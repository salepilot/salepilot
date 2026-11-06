import React, { useId } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

export interface CookieBannerProps {
  onAcceptAll: () => void;
  onRejectAll: () => void;
  onConfigure: () => void;
  /** Enlace a la política de privacidad del sitio; lo aporta quien lo monta. Sin política publicada, no se pasa. */
  policyLink?: React.ReactNode;
  /** `fixed` (por defecto) lo ancla al pie de la ventana; `inline` lo deja en el flujo, para el catálogo. */
  placement?: 'fixed' | 'inline';
}

/**
 * Aviso de cookies no bloqueante, al pie (patrón T6). «Aceptar todas» y «Rechazar no esenciales» tienen el mismo peso
 * visual y el mismo número de clics; «Configurar» abre las categorías. No roba el foco ni tapa la página con un muro.
 */
export const CookieBanner: React.FC<CookieBannerProps> = ({
  onAcceptAll,
  onRejectAll,
  onConfigure,
  policyLink,
  placement = 'fixed',
}) => {
  const { t } = useTranslation();
  const titleId = useId();

  return (
    <section
      role="region"
      aria-labelledby={titleId}
      className={`${placement === 'fixed' ? 'fixed inset-x-0 bottom-0 z-50 shadow-xl' : ''} border-t border-[var(--color-border)] bg-[var(--color-surface)] p-4 sm:p-5`}
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 gap-3">
          <Icon name="Cookie" size="md" variant="primary" className="mt-0.5 shrink-0" />
          <div className="min-w-0 space-y-1">
            <h2 id={titleId} className="text-sm font-semibold text-[var(--color-text)]">
              {t('consent.banner.title')}
            </h2>
            <p className="text-sm text-[var(--color-text-muted)]">
              {t('consent.banner.body')} {policyLink}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Button variant="outline" onClick={onConfigure}>
            <Icon name="SlidersHorizontal" size="sm" />
            {t('consent.banner.configure')}
          </Button>
          <Button variant="primary" onClick={onRejectAll}>
            <Icon name="X" size="sm" />
            {t('consent.banner.rejectAll')}
          </Button>
          <Button variant="primary" onClick={onAcceptAll}>
            <Icon name="Check" size="sm" />
            {t('consent.banner.acceptAll')}
          </Button>
        </div>
      </div>
    </section>
  );
};
