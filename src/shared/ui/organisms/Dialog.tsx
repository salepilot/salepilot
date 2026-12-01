import React, { useEffect, useId, useRef } from 'react';
import { useTranslation } from '@/shared/i18n';
import { DIALOG_MAX_WIDTH } from './overlay.styles';
import { X } from 'lucide-react';
import { IconButton } from '../molecules/IconButton';

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  showCloseButton?: boolean;
  /**
   * Permite cerrar con Escape o con un clic en el fondo. Se desactiva en flujos
   * destructivos o con datos escritos, donde un roce no debe perder el progreso.
   */
  dismissible?: boolean;
}

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'md',
  showCloseButton = true,
  dismissible = true,
}) => {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // Devuelve el foco a quien abrió el diálogo. El `<dialog>` se desmonta al cerrar, así que el navegador no puede restaurarlo solo.
  // Se declara antes del efecto que abre el diálogo: `showModal` mueve el foco adentro y aquí se guarda el elemento previo.
  useEffect(() => {
    if (!isOpen) return undefined;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (trigger?.isConnected) trigger.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        try {
          if (typeof dialog.showModal === 'function' && !dialog.showModal.toString().includes('Not implemented')) {
            dialog.showModal();
          } else {
            dialog.open = true;
          }
        } catch {
          dialog.open = true;
        }
      }
    } else {
      if (dialog.open) {
        try {
          if (typeof dialog.close === 'function' && !dialog.close.toString().includes('Not implemented')) {
            dialog.close();
          } else {
            dialog.open = false;
          }
        } catch {
          dialog.open = false;
        }
      }
    }
  }, [isOpen]);

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement, Event>) => {
    e.preventDefault();
    if (dismissible) onClose();
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    if (dismissible && e.target === dialogRef.current) {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- cerrar al pulsar el fondo es un atajo; el teclado cierra con Escape (onCancel) y con el botón de cerrar
    <dialog
      ref={dialogRef}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
      aria-label={title ? undefined : t('ui.dialog')}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      className={`w-[calc(100%-2rem)] ${DIALOG_MAX_WIDTH[maxWidth]} p-0 rounded-2xl bg-[var(--color-surface)] text-[var(--color-text)] border border-[var(--color-border)] shadow-xl backdrop:bg-black/50 backdrop:backdrop-blur-sm transition-all overflow-hidden my-auto mx-auto inset-0`}
    >
      <div className="p-5 sm:p-6 flex flex-col max-h-[85dvh] overflow-y-auto scroll-thin">
        {(title || showCloseButton) && (
          <div className="flex items-start justify-between gap-4 mb-4 pb-2 border-b border-[var(--color-border-subtle)] shrink-0">
            <div>
              {title && (
                <h2 id={titleId} className="text-lg font-semibold text-[var(--color-text)]">
                  {title}
                </h2>
              )}
              {description && (
                <p id={descriptionId} className="text-sm text-[var(--color-text-muted)] mt-0.5">
                  {description}
                </p>
              )}
            </div>
            {showCloseButton && (
              <IconButton
                aria-label={t('ui.closeDialog')}
                variant="ghost"
                size="sm"
                tooltip={false}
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
