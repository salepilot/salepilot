import React, { useRef } from 'react';
import { Store } from 'lucide-react';
import { useTranslation } from '@/shared/i18n';
import { useRouteFocusAndTitle } from '@/app/hooks/useRouteFocusAndTitle';

/** Se muestra en lugar de toda la tienda cuando el servidor dice que no se puede visitar (borrador o suspendida). */
export const StoreUnavailable: React.FC = () => {
  const { t } = useTranslation();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useRouteFocusAndTitle(t('storefront.unavailable.title'), headingRef);

  return (
    <main id="main-content" className="min-h-screen flex items-center justify-center px-4 bg-[var(--color-surface)] text-[var(--color-text)]">
      <div className="max-w-md text-center space-y-4">
        <div aria-hidden="true" className="w-20 h-20 mx-auto rounded-full bg-[var(--color-surface-subtle)] text-[var(--color-text-subtle)] flex items-center justify-center">
          <Store className="w-10 h-10" />
        </div>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-bold focus:outline-none">
          {t('storefront.unavailable.title')}
        </h1>
        <p className="text-[var(--color-text-muted)]">{t('storefront.unavailable.description')}</p>
      </div>
    </main>
  );
};
