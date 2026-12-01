import React, { useEffect, useId, useRef } from 'react';
import { useTranslation } from '@/shared/i18n';
import { SHEET_POSITION } from './overlay.styles';

const SHEET_BOTTOM = 'bottom';
import { X } from 'lucide-react';
import { IconButton } from '../molecules/IconButton';

export interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  position?: 'bottom' | 'right';
  /** Se pinta al pie, fuera del área con scroll. */
  footer?: React.ReactNode;
  /** Nombre accesible del diálogo cuando el título visual no basta. */
  ariaLabel?: string;
}

export const Sheet: React.FC<SheetProps> = ({
  isOpen,
  onClose,
  title,
  children,
  position = 'bottom',
  ariaLabel,
  footer,
}) => {
  const { t } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else {
      if (dialog.open) {
        dialog.close();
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

  if (!isOpen) return null;

  const positionStyles = SHEET_POSITION[position];

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- cerrar al pulsar el fondo es un atajo; el teclado cierra con Escape (onCancel) y con el botón de cerrar
    <dialog
      ref={dialogRef}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      {...(ariaLabel ? { 'aria-label': ariaLabel } : title ? { 'aria-labelledby': titleId } : {})}
      className={`p-0 max-h-none bg-[var(--color-surface)] text-[var(--color-text)] shadow-2xl backdrop:bg-black/50 overflow-hidden inset-0 ${positionStyles}`}
    >
      <div
        className={`flex flex-col h-full safe-padding-bottom ${position === SHEET_BOTTOM ? 'max-h-[85dvh]' : ''}`}
      >
        {position === SHEET_BOTTOM && (
          <div className="w-12 h-1.5 bg-[var(--color-border-strong)] rounded-full mx-auto my-2.5 shrink-0" />
        )}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[var(--color-border-subtle)] shrink-0">
          <div id={title ? titleId : undefined} className="text-base font-semibold text-[var(--color-text)]">
            {title}
          </div>
          <IconButton
            aria-label={t('ui.closePanel')}
            variant="ghost"
            size="sm"
            onClick={onClose}
          >
            <X className="w-5 h-5" />
          </IconButton>
        </div>

        <div className="flex-1 overflow-y-auto scroll-thin p-5">{children}</div>
        {footer && <div className="shrink-0">{footer}</div>}
      </div>
    </dialog>
  );
};
