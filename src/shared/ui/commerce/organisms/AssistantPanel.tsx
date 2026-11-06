import React from 'react';
import { Avatar } from '../../atoms/Avatar';
import { Icon } from '../../atoms/Icon';
import { IconButton } from '../../molecules/IconButton';
import { useTranslation } from '@/shared/i18n';

interface AssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  /** Nombre visible del asesor; si falta, se usa «Asesor de compras». */
  title?: string;
  /** Línea bajo el título: negocio y aviso de que es un asistente de IA. */
  subtitle?: string;
  /** Avatar del asesor; si falta, se usa el icono del asistente. */
  avatarUrl?: string | null;
  avatarAlt?: string;
  children?: React.ReactNode;
}

const PANEL_TITLE_ID = 'assistant-panel-title';
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const AssistantPanel: React.FC<AssistantPanelProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  avatarUrl,
  avatarAlt,
  children,
}) => {
  const { t } = useTranslation();
  const panelRef = React.useRef<HTMLDivElement>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);
  const onCloseRef = React.useRef(onClose);

  React.useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  React.useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusTimer = window.setTimeout(() => panelRef.current?.focus(), 50);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      if (!focusable || focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby={PANEL_TITLE_ID}
      className="fixed inset-x-2 top-16 bottom-2 md:inset-auto md:bottom-24 md:right-6 md:w-96 md:h-[600px] md:max-h-[70vh] overflow-hidden bg-[var(--color-surface)] rounded-2xl shadow-2xl border z-50 flex flex-col focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] animate-slide-up-fade"
    >
      <div className="p-4 border-b flex items-center justify-between gap-2 bg-[var(--color-primary)] text-[var(--color-primary-contrast)] rounded-t-2xl">
        <div className="flex min-w-0 items-center gap-3">
          {avatarUrl ? (
            <Avatar src={avatarUrl} alt={avatarAlt ?? title ?? t('storefront.assistant.title')} size="sm" imageFit="contain" />
          ) : (
            <div
              aria-hidden="true"
              className="w-8 h-8 shrink-0 bg-[var(--color-surface)]/20 rounded-full flex items-center justify-center"
            >
              <Icon name="Bot" size={20} />
            </div>
          )}
          <div className="min-w-0">
            <h2 id={PANEL_TITLE_ID} className="font-bold text-sm truncate">
              {title ?? t('storefront.assistant.title')}
            </h2>
            <span className="text-xs text-[var(--color-primary-contrast)] flex items-center gap-1.5 min-w-0">
              <span className="w-2 h-2 shrink-0 bg-[var(--color-success)] rounded-full" aria-hidden="true" />
              <span className="truncate">{subtitle ?? t('storefront.assistant.subtitleNoStore')}</span>
            </span>
          </div>
        </div>
        <IconButton
          aria-label={t('storefront.assistant.close')}
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="text-[var(--color-primary-contrast)] hover:bg-[var(--color-surface)]/10 min-h-[44px] min-w-[44px] shrink-0"
        >
          <Icon name="X" size={20} />
        </IconButton>
      </div>
      <div className="flex-1 min-h-0 flex flex-col bg-[var(--color-surface-subtle)]">
        {children || (
          <div className="flex-1 p-4 flex flex-col justify-center items-center text-center gap-2">
            <p className="text-[var(--color-text-muted)] text-sm">{t('storefront.assistant.welcome')}</p>
          </div>
        )}
      </div>
    </div>
  );
};
