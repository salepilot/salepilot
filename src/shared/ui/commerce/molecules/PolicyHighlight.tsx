import React from 'react';
import { Card } from '../../atoms/Card';

import { Icon } from '../../atoms/Icon';

interface PolicyHighlightProps {
  icon: React.ElementType;
  title: string;
  text: string;
  /** `card` en el inicio; `inline` en la ficha para no competir con el botón de compra. */
  variant?: 'card' | 'inline';
  className?: string;
}

/** Extracto de una política del negocio. Solo se renderiza con el texto que configuró la tienda. */
export const PolicyHighlight: React.FC<PolicyHighlightProps> = ({
  icon,
  title,
  text,
  variant = 'card',
  className = '',
}) => {
  if (variant === 'inline') {
    return (
      <div className={`flex items-center gap-2.5 p-2 bg-[var(--color-surface-subtle)] rounded-xl ${className}`}>
        <span aria-hidden="true" className="text-[var(--color-primary)] shrink-0">
          <Icon icon={icon} size="sm" />
        </span>
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-[var(--color-text)]">{title}</span>
          <span className="block text-xs text-[var(--color-text-muted)]">{text}</span>
        </span>
      </div>
    );
  }

  return (
    <Card className={`flex flex-col gap-2 ${className}`}>
      <span aria-hidden="true" className="text-[var(--color-primary)]">
        <Icon icon={icon} size="md" />
      </span>
      <h3 className="font-bold text-[var(--color-text)]">{title}</h3>
      <p className="text-sm text-[var(--color-text-muted)]">{text}</p>
    </Card>
  );
};
