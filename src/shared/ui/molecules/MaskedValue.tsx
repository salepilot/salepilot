import React, { useEffect, useState } from 'react';
import { Copy, Eye, EyeOff } from 'lucide-react';
import { IconButton } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { MASK_PLACEHOLDER } from './MaskedValue.constants';

interface MaskedValueProps {
  value: string;
  isMasked?: boolean;
  type?: 'phone' | 'email' | 'text';
  /**
   * Contexto del dato para lectores de pantalla (p. ej. «teléfono de Laura Gómez»).
   * Evita repetir «Mostrar dato» tantas veces como celdas hay en una tabla.
   */
  label?: string;
  /** Muestra el botón de copiar (útil en la ficha, innecesario en listas densas). */
  copyable?: boolean;
  /**
   * Fuerza el estado de visibilidad. La lista lo usa para un único control de privacidad
   * en lugar de un botón por celda. Si se omite, el propio componente gestiona el estado.
   */
  visible?: boolean;
  /** Oculta el botón de revelar (listas con control global). */
  showToggle?: boolean;
  /**
   * Si es `false`, el dato no se puede revelar: se muestra siempre enmascarado y sin botón.
   * Se usa cuando el rol no tiene permiso para ver el dato completo.
   */
  revealable?: boolean;
}

const COPY_FEEDBACK_MS = 2000;

export const MaskedValue: React.FC<MaskedValueProps> = ({
  value,
  isMasked: initiallyMasked = true,
  type = 'text',
  label,
  copyable = false,
  visible,
  showToggle = true,
  revealable = true,
}) => {
  const { t } = useTranslation();
  const [isVisibleState, setIsVisibleState] = useState(!initiallyMasked);
  const [isCopied, setIsCopied] = useState(false);
  const isVisible = revealable ? (visible ?? isVisibleState) : false;

  useEffect(() => {
    if (!isCopied) return;
    const timer = setTimeout(() => setIsCopied(false), COPY_FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [isCopied]);

  const getMaskedText = () => {
    if (isVisible) return value;

    if (type === 'phone') {
      const clean = value.replace(/\s/g, '');
      if (clean.length < 6) return '****';
      return `${clean.slice(0, 4)} **** **${clean.slice(-2)}`;
    }

    if (type === 'email') {
      const [user, domain] = value.split('@');
      if (!domain) return '****';
      return `${(user ?? '').slice(0, 2)}****@${domain}`;
    }

    return MASK_PLACEHOLDER;
  };

  const revealLabel = label
    ? t(isVisible ? 'common.hideValueOf' : 'common.showValueOf', { label })
    : t(isVisible ? 'common.hideValue' : 'common.showValue');

  const copy = () => {
    void navigator.clipboard?.writeText(value)?.then(
      () => setIsCopied(true),
      () => undefined,
    );
  };

  return (
    <div className="flex items-center gap-2">
      <span
        className={`whitespace-nowrap transition-all duration-200 ${
          !isVisible ? 'text-[var(--color-text-subtle)] font-mono tracking-widest' : ''
        }`}
      >
        {getMaskedText()}
      </span>
      {showToggle && revealable && (
        <IconButton
          size="sm"
          variant="ghost"
          onClick={() => setIsVisibleState(!isVisibleState)}
          className="bg-[var(--color-surface-subtle)]"
          aria-label={revealLabel}
          title={revealLabel}
        >
          {isVisible ? <EyeOff size={14} aria-hidden="true" /> : <Eye size={14} aria-hidden="true" />}
        </IconButton>
      )}
      {copyable && revealable && (
        <IconButton
          size="sm"
          variant="ghost"
          onClick={copy}
          aria-label={label ? t('common.copyValueOf', { label }) : t('common.copyValue')}
          title={label ? t('common.copyValueOf', { label }) : t('common.copyValue')}
        >
          {isCopied ? <span className="text-xs font-semibold">{t('common.copied')}</span> : <Copy size={14} aria-hidden="true" />}
        </IconButton>
      )}
      {isCopied && (
        <span role="status" className="sr-only">
          {label ? t('common.copiedOf', { label }) : t('common.copied')}
        </span>
      )}
    </div>
  );
};
