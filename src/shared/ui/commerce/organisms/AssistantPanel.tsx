import React from 'react';
import { Bot, X } from 'lucide-react';
import { IconButton } from '../../atoms/IconButton';
import { useTranslation } from '@/shared/i18n';

interface AssistantPanelProps {
  isOpen: boolean;
  onClose: () => void;
  children?: React.ReactNode;
}

export const AssistantPanel: React.FC<AssistantPanelProps> = ({ isOpen, onClose, children }) => {
  const { t } = useTranslation();
  const panelRef = React.useRef<HTMLDivElement>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setTimeout(() => {
        panelRef.current?.focus();
      }, 50);

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };

      window.addEventListener('keydown', handleKeyDown);
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
          previousFocusRef.current.focus();
        }
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={t('storefront.assistant.panelLabel')}
      className="fixed inset-x-2 top-16 bottom-2 md:inset-auto md:bottom-24 md:right-6 md:w-96 md:h-[500px] md:max-h-[70vh] bg-[var(--color-surface)] rounded-2xl shadow-2xl border z-50 flex flex-col focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)] animate-slide-up-fade"
    >
      <div className="p-4 border-b flex items-center justify-between bg-[var(--color-primary)] text-[var(--color-primary-contrast)] rounded-t-2xl">
        <div className="flex items-center gap-3">
          <div aria-hidden="true" className="w-8 h-8 bg-[var(--color-surface)]/20 rounded-full flex items-center justify-center"><Bot className="w-5 h-5" /></div>
          <div>
            <h2 className="font-bold text-sm">{t('storefront.assistant.title')}</h2>
            <span className="text-xs text-[var(--color-primary-contrast)] flex items-center gap-1">
              <span className="w-2 h-2 bg-[var(--color-success)] rounded-full animate-pulse" aria-hidden="true" />
              {t('storefront.assistant.online')}
            </span>
          </div>
        </div>
        <IconButton
          aria-label={t('storefront.assistant.close')}
          variant="ghost"
          size="sm"
          onClick={onClose}
          className="text-[var(--color-primary-contrast)] hover:bg-[var(--color-surface)]/10 min-h-[44px] min-w-[44px]"
        >
          <X aria-hidden="true" className="w-5 h-5" />
        </IconButton>
      </div>
      <div className="flex-1 overflow-y-auto scroll-thin bg-[var(--color-surface-subtle)] flex flex-col">
        {children || (
          <div className="flex-1 p-4 flex flex-col justify-center items-center text-center gap-2">
            <p className="text-[var(--color-text-muted)] text-sm">{t('storefront.assistant.welcome')}</p>
          </div>
        )}
      </div>
    </div>
  );
};
