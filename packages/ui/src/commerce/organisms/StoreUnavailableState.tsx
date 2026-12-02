import React from 'react';
import { Icon } from '../../atoms/Icon';
import { useTranslation } from '../../i18n/index';
import { ContactBlock } from './ContactBlock';
import { STORE_UNAVAILABLE_COPY, STORE_UNAVAILABLE_HEADING_CLASS } from './storeUnavailableState.styles';

export type StoreUnavailableHeadingLevel = 'h1' | 'h2';

/** Canal de atención que el vendedor ya publica (datos legales de «Mi tienda»); nunca datos de personas. */
export interface StoreSuspendedSeller {
  name: string;
  supportEmail: string;
  phone: string;
}

interface StoreUnavailableStateProps {
  /** Para mover el foco al título desde la página que lo usa. */
  headingRef?: React.Ref<HTMLHeadingElement>;
  /** Nivel del título; `h2` cuando se muestra dentro de otra página (Design System). */
  headingLevel?: StoreUnavailableHeadingLevel;
  /**
   * Con el canal del vendedor, el estado es «temporalmente no disponible» (suspensión de la plataforma): no hay
   * compra ni carrito y se muestra cómo contactar al vendedor. Sin él, es el estado de borrador o no publicada.
   */
  seller?: StoreSuspendedSeller;
  /** `page` ocupa toda la pantalla; `inline` se incrusta en una página existente. */
  variant?: 'page' | 'inline';
  className?: string;
}

/**
 * Estado de tienda no disponible (borrador o suspendida por la plataforma). No muestra menú ni catálogo:
 * el servidor decide el estado y el front solo lo refleja.
 */
export const StoreUnavailableState: React.FC<StoreUnavailableStateProps> = ({
  headingRef,
  seller,
  headingLevel = 'h1',
  variant = 'page',
  className = '',
}) => {
  const { t } = useTranslation();
  const { title: titleKey, description: descriptionKey } = seller ? STORE_UNAVAILABLE_COPY.suspended : STORE_UNAVAILABLE_COPY.unavailable;

  const content = (
    <div className="max-w-md text-center space-y-4">
      <div
        aria-hidden="true"
        className="w-20 h-20 mx-auto rounded-full bg-[var(--color-surface-subtle)] text-[var(--color-text-subtle)] flex items-center justify-center"
      >
        <Icon name="Store" size={40} />
      </div>
      {React.createElement(
        headingLevel,
        {
          ref: headingRef,
          tabIndex: -1,
          className: STORE_UNAVAILABLE_HEADING_CLASS,
        },
        t(titleKey)
      )}
      <p className="text-[var(--color-text-muted)]">{t(descriptionKey)}</p>
      {seller && <ContactBlock phone={seller.phone} email={seller.supportEmail} address="" className="text-left" />}
    </div>
  );

  if (variant === 'inline') {
    return (
      <section
        aria-label={t(titleKey)}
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
