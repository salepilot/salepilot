import React from 'react';
import { useTranslation } from '@/shared/i18n';
import { usePreviewMode } from '@/shared/commerce';
import { EXTENSIONS_CONSENT_CATEGORY, useConsent } from '@/shared/consent';
import { usePublicExtensions, type PublicExtension, type StoreExtensionSlot } from '../hooks/usePublicExtensions';

/** Límites de altura de una extensión, en px; el servidor ya los respeta y aquí se vuelven a exigir. */
export const EXTENSION_MIN_HEIGHT = 80;
export const EXTENSION_MAX_HEIGHT = 600;

/**
 * Atributos del iframe aislado: solo scripts propios de la extensión. Sin `allow-same-origin` la extensión no puede
 * leer cookies, almacenamiento ni el DOM de la tienda; sin `allow-top-navigation`, `allow-forms`, `allow-popups` ni
 * `allow-modals` no puede llevar a la persona a otra página ni abrir ventanas.
 */
export const EXTENSION_SANDBOX = 'allow-scripts';
export const EXTENSION_REFERRER_POLICY = 'no-referrer';

/** Solo https: cualquier otra cosa (http, javascript:, data:) no se pinta. */
export const isSafeExtensionSource = (value: string): boolean => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};

const clampHeight = (height: number): number => Math.min(EXTENSION_MAX_HEIGHT, Math.max(EXTENSION_MIN_HEIGHT, height));

const ExtensionFrame: React.FC<{ extension: PublicExtension }> = ({ extension }) => (
  <iframe
    title={extension.name}
    src={extension.src}
    sandbox={EXTENSION_SANDBOX}
    referrerPolicy={EXTENSION_REFERRER_POLICY}
    loading="lazy"
    height={clampHeight(extension.height)}
    className="w-full rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]"
  />
);

/**
 * Espacio con nombre donde la tienda admite extensiones de terceros que el propietario activó. Cada una se muestra en
 * un iframe aislado y de altura fija: no comparte nada con la tienda. Sin extensiones activas en este espacio, o si
 * la consulta falla, no se pinta nada y la página queda igual que sin la función.
 */
export const ExtensionSlot: React.FC<{ slot: StoreExtensionSlot }> = ({ slot }) => {
  const { t } = useTranslation();
  const isPreview = usePreviewMode();
  const { isAllowed } = useConsent();
  // Contenido de terceros: no se pide ni se pinta hasta que la persona lo permita (patrón T6).
  const hasConsent = isAllowed(EXTENSIONS_CONSENT_CATEGORY);
  const { data } = usePublicExtensions({ enabled: !isPreview && hasConsent });
  const extensions = (data ?? []).filter((extension) => extension.slot === slot && isSafeExtensionSource(extension.src));
  if (isPreview || !hasConsent || extensions.length === 0) return null;

  return (
    <section aria-label={t('storefront.extensions.region')} className="space-y-4">
      {extensions.map((extension) => (
        <ExtensionFrame key={extension.id} extension={extension} />
      ))}
    </section>
  );
};
