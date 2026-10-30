/* eslint-disable i18next/no-literal-string */
import React, { createContext, useContext, useState, useCallback } from 'react';
import { useTranslation } from '@/shared/i18n';
import { IconButton, Icon } from '../atoms';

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
                <Icon 
                  name={item.type === 'success' ? 'CheckCircle2' : item.type === 'info' ? 'Info' : 'AlertCircle'} 
                  size="md" 
                  variant={item.type === 'danger' ? 'danger' : item.type === 'warning' ? 'warning' : item.type === 'success' ? 'success' : 'info'} 
                />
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
                <Icon name="X" size="sm" />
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
}

export const Toast: React.FC<ToastProps> = ({ title, variant = 'info', onClose }) => {
  const { t } = useTranslation();
  return (
    <div
      role={variant === 'danger' ? 'alert' : 'status'}
      aria-live={variant === 'danger' ? 'assertive' : 'polite'}
      className="fixed bottom-4 right-4 z-50 flex items-center justify-between gap-3 p-3.5 px-4 rounded-2xl shadow-xl bg-gray-900 text-white border border-gray-800 max-w-sm"
    >
      <div className="flex items-center gap-2.5 text-xs font-medium">
        <Icon 
          name={variant === 'success' ? 'CheckCircle2' : variant === 'info' ? 'Info' : 'AlertCircle'} 
          size="sm" 
          className="shrink-0"
          variant={variant === 'danger' ? 'danger' : variant === 'warning' ? 'warning' : variant === 'success' ? 'success' : 'info'}
        />
        <span>{title}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="text-gray-400 hover:text-white p-1 rounded-lg shrink-0"
          aria-label={t('ui.closeNotification')}
        >
          <Icon name="X" size="xs" />
        </button>
      )}
    </div>
  );
};
