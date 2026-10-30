import React from 'react';
import { Store } from 'lucide-react';
import { Icon } from '../../atoms/Icon';
import { useTranslation } from '@/shared/i18n';
import { STORE_UNAVAILABLE_HEADING_CLASS } from './storeUnavailableState.styles';

export type StoreUnavailableHeadingLevel = 'h1' | 'h2';

interface StoreUnavailableStateProps {
  /** Para mover el foco al título desde la página que lo usa. */
  headingRef?: React.Ref<HTMLHeadingElement>;
  /** Nivel del título; `h2` cuando se muestra dentro de otra página (Design System). */
  headingLevel?: StoreUnavailableHeadingLevel;
  /** `page` ocupa toda la pantalla; `inline` se incrusta en una página existente. */
  variant?: 'page' | 'inline';
  className?: string;
}

/**
 * Estado de tienda no disponible (borrador o suspendida). No muestra menú ni catálogo:
 * el servidor decide el estado y el front solo lo refleja.
 */
export const StoreUnavailableState: React.FC<StoreUnavailableStateProps> = ({
  headingRef,
  headingLevel = 'h1',
  variant = 'page',
  className = '',
}) => {
  const { t } = useTranslation();

  const content = (
    <div className="max-w-md text-center space-y-4">
      <div
        aria-hidden="true"
        className="w-20 h-20 mx-auto rounded-full bg-[var(--color-surface-subtle)] text-[var(--color-text-subtle)] flex items-center justify-center"
      >
        <Icon icon={Store} size="lg" />
      </div>
      {React.createElement(
        headingLevel,
        {
          ref: headingRef,
          tabIndex: -1,
          className: STORE_UNAVAILABLE_HEADING_CLASS,
        },
        t('storefront.unavailable.title')
      )}
      <p className="text-[var(--color-text-muted)]">{t('storefront.unavailable.description')}</p>
    </div>
  );

  if (variant === 'inline') {
    return (
      <section
        aria-label={t('storefront.unavailable.title')}
        className={`rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-4 py-8 ${className}`}
      >
        {content}
      </section>
    );
  }

  return (
    <main
      id="main-content"
      className={`min-h-screen flex items-center justify-center px-4 bg-[var(--color-surface)] text-[var(--color-text)] ${className}`}
    >
      {content}
    </main>
  );
};
