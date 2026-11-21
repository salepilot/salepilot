import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { IconButton } from './IconButton';
import { useTranslation } from '@/shared/i18n';
import { ALERT_ROLE } from './alertBanner.constants';

export type AlertBannerVariant = 'info' | 'success' | 'warning' | 'danger';

interface AlertBannerProps {
  variant?: AlertBannerVariant;
  title: string;
  description?: string | undefined;
  /** Acciones de recuperación (por ejemplo, «Actualizar carrito»). */
  children?: React.ReactNode;
  onDismiss?: () => void;
  dismissLabel?: string;
  /** Id del aviso, para `aria-describedby` de los campos que explica. */
  id?: string;
  /** Variante de formulario (`FormAlert`): menos relleno y texto de 12 px, sin animación de entrada. */
  compact?: boolean;
  className?: string;
}

const VARIANT_CLASSES: Record<AlertBannerVariant, string> = {
  info: 'bg-[var(--color-info-bg)] border-[var(--color-info)] text-[var(--color-info-text)]',
  success: 'bg-[var(--color-success-bg)] border-[var(--color-success)] text-[var(--color-success-text)]',
  warning: 'bg-[var(--color-warning-bg)] border-[var(--color-warning)] text-[var(--color-warning-text)]',
  danger: 'bg-[var(--color-danger-bg)] border-[var(--color-danger)] text-[var(--color-danger-text)]',
};

const VARIANT_ICON = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
} as const;

/** Aviso contextual con acciones. `danger` y `warning` se anuncian de inmediato (`role="alert"`). */
export const AlertBanner: React.FC<AlertBannerProps> = ({
  variant = 'info',
  title,
  description,
  children,
  onDismiss,
  dismissLabel,
  id,
  compact = false,
  className = '',
}) => {
  const { t } = useTranslation();
  const Icon = VARIANT_ICON[variant];
  const role = variant === 'danger' || variant === 'warning' ? ALERT_ROLE.immediate : ALERT_ROLE.polite;

  return (
    <div
      id={id}
      role={role}
      className={`border-l-4 rounded-xl space-y-2 ${compact ? 'p-3' : 'p-4 animate-slide-down'} ${VARIANT_CLASSES[variant]} ${className}`}
    >
      <div className="flex items-start gap-2">
        <Icon aria-hidden="true" className="w-5 h-5 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0 space-y-1">
          <p className={compact ? 'font-semibold text-xs' : 'font-bold text-base'}>{title}</p>
          {description && <p className="text-xs">{description}</p>}
        </div>
        {onDismiss && (
          <IconButton aria-label={dismissLabel ?? t('common.close')} variant="ghost" size="sm" onClick={onDismiss} className="text-current -m-1">
            <X aria-hidden="true" className="w-4 h-4" />
          </IconButton>
        )}
      </div>
      {children && <div className="flex flex-wrap gap-3 pt-1">{children}</div>}
    </div>
  );
};
