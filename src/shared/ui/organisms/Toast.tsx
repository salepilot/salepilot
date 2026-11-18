import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { CheckCircle2, AlertTriangle, Info, X, XCircle, type LucideIcon } from 'lucide-react';
import { IconButton } from '../molecules/IconButton';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  title?: string;
  duration?: number;
}

export interface ToastOptions {
  type: ToastType;
  message: string;
  title?: string;
  duration?: number;
}

interface ToastContextType {
  toast: (options: ToastOptions) => void;
  showSuccess: (message: string, title?: string) => void;
  showError: (message: string, title?: string) => void;
  showWarning: (message: string, title?: string) => void;
  showInfo: (message: string, title?: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const DEFAULT_DURATION = 4000;
const MAX_TOASTS = 5;
const EXIT_ANIMATION_MS = 200;

const TOAST_VARIANTS: Record<ToastType, { Icon: LucideIcon; container: string }> = {
  success: {
    Icon: CheckCircle2,
    container:
      'bg-[var(--color-success-bg)] border-[var(--color-success)] text-[var(--color-success-text)]',
  },
  error: {
    Icon: XCircle,
    container:
      'bg-[var(--color-danger-bg)] border-[var(--color-danger)] text-[var(--color-danger-text)]',
  },
  warning: {
    Icon: AlertTriangle,
    container:
      'bg-[var(--color-warning-bg)] border-[var(--color-warning)] text-[var(--color-warning-text)]',
  },
  info: {
    Icon: Info,
    container: 'bg-[var(--color-info-bg)] border-[var(--color-info)] text-[var(--color-info-text)]',
  },
};

interface ToastCardProps {
  item: ToastItem;
  leaving: boolean;
  onDismiss: (id: string) => void;
}

const ToastCard: React.FC<ToastCardProps> = ({ item, leaving, onDismiss }) => {
  const { t } = useTranslation();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const remainingRef = useRef(item.duration ?? DEFAULT_DURATION);
  const startedAtRef = useRef<number | null>(null);

  const paused = hovered || focused;

  useEffect(() => {
    if (leaving || paused) return;
    if (item.duration !== undefined && item.duration <= 0) return;

    startedAtRef.current = Date.now();
    const timer = window.setTimeout(() => onDismiss(item.id), remainingRef.current);

    return () => {
      window.clearTimeout(timer);
      if (startedAtRef.current !== null) {
        remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedAtRef.current));
        startedAtRef.current = null;
      }
    };
  }, [leaving, paused, item.id, item.duration, onDismiss]);

  const { Icon, container } = TOAST_VARIANTS[item.type];
  const assertive = item.type === 'error';

  return (
    <div
      role={assertive ? 'alert' : 'status'}
      aria-live={assertive ? 'assertive' : 'polite'}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border border-l-4 shadow-lg ${container} ${leaving ? 'animate-toast-out' : 'animate-slide-up'}`}
    >
      <div className="shrink-0 mt-0.5">
        <Icon aria-hidden="true" className="w-6 h-6" />
      </div>
      <div className="flex-1 min-w-0">
        {item.title && (
          <h4 className="text-lg font-semibold leading-tight mb-1">{item.title}</h4>
        )}
        <p className="text-base leading-snug">{item.message}</p>
      </div>
      <IconButton
        aria-label={t('ui.closeNotification')}
        variant="ghost"
        size="sm"
        className="shrink-0 -mr-1 -mt-1 !text-current"
        onClick={() => onDismiss(item.id)}
      >
        <X className="w-4 h-4" />
      </IconButton>
    </div>
  );
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [leavingIds, setLeavingIds] = useState<ReadonlySet<string>>(new Set<string>());
  const exitTimersRef = useRef(new Map<string, number>());

  const removeToast = useCallback((id: string) => {
    const timer = exitTimersRef.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      exitTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
    setLeavingIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }, []);

  const dismissToast = useCallback((id: string) => {
    setLeavingIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    const timer = window.setTimeout(() => removeToast(id), EXIT_ANIMATION_MS);
    exitTimersRef.current.set(id, timer);
  }, [removeToast]);

  useEffect(() => {
    const timers = exitTimersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const toast = useCallback((options: ToastOptions) => {
    const { type, message, title, duration } = options;
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const item: ToastItem = { id, type, message };
    if (title !== undefined) item.title = title;
    if (duration !== undefined) item.duration = duration;

    setToasts((prev) => {
      const next = [...prev, item];
      return next.length > MAX_TOASTS ? next.slice(next.length - MAX_TOASTS) : next;
    });
  }, []);

  const showSuccess = useCallback((message: string, title?: string) => {
    const options: ToastOptions = { type: 'success', message };
    if (title !== undefined) options.title = title;
    toast(options);
  }, [toast]);

  const showError = useCallback((message: string, title?: string) => {
    const options: ToastOptions = { type: 'error', message };
    if (title !== undefined) options.title = title;
    toast(options);
  }, [toast]);

  const showWarning = useCallback((message: string, title?: string) => {
    const options: ToastOptions = { type: 'warning', message };
    if (title !== undefined) options.title = title;
    toast(options);
  }, [toast]);

  const showInfo = useCallback((message: string, title?: string) => {
    const options: ToastOptions = { type: 'info', message };
    if (title !== undefined) options.title = title;
    toast(options);
  }, [toast]);

  const contextValue = useMemo(
    () => ({ toast, showSuccess, showError, showWarning, showInfo }),
    [toast, showSuccess, showError, showWarning, showInfo],
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      <div className="fixed bottom-4 right-4 z-[var(--z-toast)] flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
        {toasts.map((item) => (
          <ToastCard
            key={item.id}
            item={item}
            leaving={leavingIds.has(item.id)}
            onDismiss={dismissToast}
          />
        ))}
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
