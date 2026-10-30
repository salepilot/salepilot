import React, { createContext, useContext, useState, useCallback } from 'react';
import { useTranslation } from '@/shared/i18n';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { IconButton } from '../molecules/IconButton';

export type ToastType = 'success' | 'danger' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  title?: string | undefined;
  duration?: number | undefined;
}

interface ToastContextType {
  toast: (options: Omit<ToastItem, 'id'>) => void;
  showSuccess: (message: string, title?: string) => void;
  showError: (message: string, title?: string) => void;
  showWarning: (message: string, title?: string) => void;
  showInfo: (message: string, title?: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(({ type, message, title, duration = 4000 }: Omit<ToastItem, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newToast: ToastItem = { id, type, message };
    if (title !== undefined) newToast.title = title;
    if (duration !== undefined) newToast.duration = duration;

    setToasts((prev) => [...prev, newToast]);

    if (duration && duration > 0) {
      setTimeout(() => {
        removeToast(id);
      }, duration);
    }
  }, [removeToast]);

  const showSuccess = useCallback((message: string, title?: string) => {
    const opts: Omit<ToastItem, 'id'> = { type: 'success', message };
    if (title !== undefined) opts.title = title;
    toast(opts);
  }, [toast]);

  const showError = useCallback((message: string, title?: string) => {
    const opts: Omit<ToastItem, 'id'> = { type: 'danger', message };
    if (title !== undefined) opts.title = title;
    toast(opts);
  }, [toast]);

  const showWarning = useCallback((message: string, title?: string) => {
    const opts: Omit<ToastItem, 'id'> = { type: 'warning', message };
    if (title !== undefined) opts.title = title;
    toast(opts);
  }, [toast]);

  const showInfo = useCallback((message: string, title?: string) => {
    const opts: Omit<ToastItem, 'id'> = { type: 'info', message };
    if (title !== undefined) opts.title = title;
    toast(opts);
  }, [toast]);

  return (
    <ToastContext.Provider value={{ toast, showSuccess, showError, showWarning, showInfo }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-[var(--z-toast)] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
      >
        {toasts.map((item) => {
          const isAssertive = item.type === 'danger';
          return (
            <div
              key={item.id}
              role={isAssertive ? 'alert' : 'status'}
              aria-live={isAssertive ? 'assertive' : 'polite'}
              className="pointer-events-auto flex items-start gap-3 p-4 rounded-xl border shadow-lg bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-text)] transition-all animate-slide-up"
            >
              <div className="shrink-0 mt-0.5">
                {item.type === 'success' && <CheckCircle2 className="w-5 h-5 text-[var(--color-success)]" />}
                {item.type === 'danger' && <AlertCircle className="w-5 h-5 text-[var(--color-danger)]" />}
                {item.type === 'warning' && <AlertCircle className="w-5 h-5 text-[var(--color-warning)]" />}
                {item.type === 'info' && <Info className="w-5 h-5 text-[var(--color-info)]" />}
              </div>
              <div className="flex-1 min-w-0">
                {item.title && (
                  <h4 className="text-sm font-semibold text-[var(--color-text)] mb-0.5">
                    {item.title}
                  </h4>
                )}
                <p className="text-xs text-[var(--color-text-muted)] leading-normal">
                  {item.message}
                </p>
              </div>
              <IconButton
                aria-label={t('ui.closeNotification')}
                variant="ghost"
                size="sm"
                className="shrink-0 -mr-1 -mt-1"
                onClick={() => removeToast(item.id)}
              >
                <X className="w-4 h-4" />
              </IconButton>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

const MISSING_PROVIDER = 'useToast requiere ToastProvider';

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) throw new Error(MISSING_PROVIDER);
  return context;
};

// Standalone Toast component
export interface ToastProps {
  title: string;
  variant?: 'success' | 'danger' | 'warning' | 'info';
  onClose?: () => void;
  /** Tiempo visible antes de cerrarse solo; `0` lo deja fijo. */
  duration?: number;
}

const TOAST_ICON_COLORS: Record<'success' | 'danger' | 'warning' | 'info', string> = {
  success: 'text-[var(--color-success)]',
  danger: 'text-[var(--color-danger)]',
  warning: 'text-[var(--color-warning)]',
  info: 'text-[var(--color-info)]',
};

export const Toast: React.FC<ToastProps> = ({ title, variant = 'info', onClose, duration = 4000 }) => {
  const { t } = useTranslation();

  React.useEffect(() => {
    if (!onClose || duration <= 0) return;
    const timer = setTimeout(onClose, duration);
    return () => clearTimeout(timer);
  }, [onClose, duration]);

  return (
    <div
      role={variant === 'danger' ? 'alert' : 'status'}
      aria-live={variant === 'danger' ? 'assertive' : 'polite'}
      className="fixed bottom-4 right-4 z-[var(--z-toast)] flex items-center justify-between gap-3 p-3 pl-4 rounded-2xl shadow-xl bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)] max-w-sm"
    >
      <div className="flex items-center gap-2.5 text-xs font-medium">
        {variant === 'success' && <CheckCircle2 size={16} aria-hidden="true" className={`shrink-0 ${TOAST_ICON_COLORS.success}`} />}
        {variant === 'danger' && <AlertCircle size={16} aria-hidden="true" className={`shrink-0 ${TOAST_ICON_COLORS.danger}`} />}
        {variant === 'warning' && <AlertCircle size={16} aria-hidden="true" className={`shrink-0 ${TOAST_ICON_COLORS.warning}`} />}
        {variant === 'info' && <Info size={16} aria-hidden="true" className={`shrink-0 ${TOAST_ICON_COLORS.info}`} />}
        <span>{title}</span>
      </div>
      {onClose && (
        <IconButton
          aria-label={t('ui.closeNotification')}
          title={t('ui.closeNotification')}
          variant="ghost"
          size="sm"
          onClick={onClose}
        >
          <X aria-hidden="true" className="w-4 h-4" />
        </IconButton>
      )}
    </div>
  );
};
