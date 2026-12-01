import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../../atoms/Card';
import { Icon } from '../../atoms/Icon';

const POLICY_LINK_CLASS =
  'inline-flex min-h-11 items-center gap-1 rounded-sm text-xs font-semibold text-[var(--color-primary)] no-underline hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]';

interface PolicyHighlightProps {
  icon: React.ReactNode;
  title: string;
  text: string;
  /** `card` en el inicio; `inline` en la ficha para no competir con el botón de compra. */
  variant?: 'card' | 'inline';
  /** Enlace a la política completa: el extracto se recorta para no llenar la pantalla de texto legal. */
  link?: { to: string; label: string };
  className?: string;
}

/** Extracto de una política del negocio. Solo se renderiza con el texto que configuró la tienda. */
export const PolicyHighlight: React.FC<PolicyHighlightProps> = ({
  icon,
  title,
  text,
  variant = 'card',
  link,
  className = '',
}) => {
  if (variant === 'inline') {
    return (
      <div className={`flex items-start gap-2.5 p-2 bg-[var(--color-surface-subtle)] rounded-xl ${className}`}>
        <span aria-hidden="true" className="text-[var(--color-primary)] shrink-0">{icon}</span>
        <span className="min-w-0">
          <span className="block text-xs font-semibold text-[var(--color-text)]">{title}</span>
          <span className="line-clamp-2 text-xs text-[var(--color-text-muted)]">{text}</span>
          {link && (
            <Link to={link.to} className={POLICY_LINK_CLASS}>
              {link.label}
              <Icon name="ArrowRight" size={12} />
            </Link>
          )}
        </span>
      </div>
    );
  }

  return (
    <Card className={`flex flex-col gap-2 ${className}`}>
      <span aria-hidden="true" className="text-[var(--color-primary)]">{icon}</span>
      <h3 className="font-bold text-[var(--color-text)]">{title}</h3>
      <p className="line-clamp-3 text-sm text-[var(--color-text-muted)]">{text}</p>
      {link && (
        <Link to={link.to} className={POLICY_LINK_CLASS}>
          {link.label}
          <Icon name="ArrowRight" size={12} />
        </Link>
      )}
    </Card>
  );
};
