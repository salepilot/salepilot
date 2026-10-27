import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../atoms/IconButton';

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  showCloseButton?: boolean;
}

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'md',
  showCloseButton = true,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        try {
          if (typeof dialog.showModal === 'function' && !dialog.showModal.toString().includes('Not implemented')) {
            dialog.showModal();
          } else {
            dialog.setAttribute('open', '');
          }
        } catch {
          dialog.setAttribute('open', '');
        }
      }
    } else {
      if (dialog.open) {
        try {
          if (typeof dialog.close === 'function' && !dialog.close.toString().includes('Not implemented')) {
            dialog.close();
          } else {
            dialog.removeAttribute('open');
          }
        } catch {
          dialog.removeAttribute('open');
        }
      }
    }
  }, [isOpen]);

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement, Event>) => {
    e.preventDefault();
    onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (e.target === dialogRef.current) {
      onClose();
    }
  };

  const maxWidthClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    full: 'max-w-4xl',
  };

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      className={`w-[calc(100%-2rem)] ${maxWidthClasses[maxWidth]} p-0 rounded-2xl bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)] shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-sm transition-all overflow-hidden my-auto mx-auto inset-0`}
    >
      <div className="p-5 sm:p-6 flex flex-col max-h-[85dvh] overflow-y-auto">
        {(title || showCloseButton) && (
          <div className="flex items-start justify-between gap-4 mb-4 pb-2 border-b border-[var(--color-border-subtle)] shrink-0">
            <div>
              {title && (
                <h2 className="text-lg font-semibold text-[var(--color-text)]">
                  {title}
                </h2>
              )}
              {description && (
                <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
                  {description}
                </p>
              )}
            </div>
            {showCloseButton && (
              <IconButton
                aria-label="Cerrar ventana modal"
                variant="ghost"
                size="sm"
                onClick={onClose}
              >
                <X className="w-5 h-5" />
              </IconButton>
            )}
          </div>
        )}

        <div className="flex-1">{children}</div>
      </div>
    </dialog>
  );
};
