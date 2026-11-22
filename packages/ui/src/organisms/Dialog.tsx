import { useEffect, useId, useRef, type ReactNode, type SyntheticEvent } from 'react';
import { X } from 'lucide-react';
import { IconButton } from '../molecules/IconButton';
import { DIALOG_MAX_WIDTH, NOT_IMPLEMENTED_MARK, type DialogMaxWidth } from './dialog.styles';

export interface DialogProps {
  isOpen: boolean;
  /** Cierra el diálogo. Con `dismissible={false}` Escape y el clic fuera no lo llaman: solo los botones del contenido. */
  onClose: () => void;
  title?: ReactNode;
  /** Texto de apoyo bajo el título (referenciado por `aria-describedby`). */
  description?: ReactNode;
  children: ReactNode;
  maxWidth?: DialogMaxWidth | undefined;
  /** Botón de cerrar (solo icono, 44×44) en la cabecera; requiere `closeLabel`. */
  showCloseButton?: boolean | undefined;
  /** Nombre accesible del botón de cerrar, ya traducido. */
  closeLabel?: string | undefined;
  /** Nombre accesible del diálogo cuando no tiene título visible, ya traducido. */
  fallbackLabel?: string | undefined;
  /**
   * Permite cerrar con Escape o con un clic en el fondo. Se desactiva en flujos destructivos o con datos escritos,
   * donde un roce no debe perder el progreso.
   */
  dismissible?: boolean | undefined;
}

const openModal = (dialog: HTMLDialogElement): void => {
  try {
    if (typeof dialog.showModal === 'function' && !dialog.showModal.toString().includes(NOT_IMPLEMENTED_MARK)) dialog.showModal();
    else dialog.open = true;
  } catch {
    dialog.open = true;
  }
};

const closeModal = (dialog: HTMLDialogElement): void => {
  try {
    if (typeof dialog.close === 'function' && !dialog.close.toString().includes(NOT_IMPLEMENTED_MARK)) dialog.close();
    else dialog.open = false;
  } catch {
    dialog.open = false;
  }
};

/**
 * Diálogo modal nativo (`<dialog>` + `showModal`), compartido por el panel y el Control Plane: foco atrapado y resto de
 * la página inerte por el navegador, `aria-labelledby` al título y, al cerrar, el foco vuelve al elemento que lo abrió
 * (si sigue en la página; si no, decide la pantalla). Con `dismissible={false}` solo se cierra con los botones del contenido.
 */
export const Dialog = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'md',
  showCloseButton = true,
  closeLabel,
  fallbackLabel,
  dismissible = true,
}: DialogProps) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // Se declara antes del efecto que abre: `showModal` mueve el foco adentro y aquí se guarda el elemento previo.
  useEffect(() => {
    if (!isOpen) return undefined;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) openModal(dialog);
    if (!isOpen && dialog.open) closeModal(dialog);
  }, [isOpen]);

  // Clic en el fondo (el propio <dialog>, no su contenido): listener nativo, no un manejador de JSX sobre un elemento no interactivo.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !dismissible || !isOpen) return undefined;
    const onBackdropClick = (event: MouseEvent): void => {
      if (event.target === dialog) onClose();
    };
    dialog.addEventListener('click', onBackdropClick);
    return () => dialog.removeEventListener('click', onBackdropClick);
  }, [dismissible, isOpen, onClose]);

  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    // Escape: el navegador cerraría el diálogo por su cuenta; aquí decide el contenido (React controla `isOpen`).
    event.preventDefault();
    if (dismissible) onClose();
  };

  if (!isOpen) return null;

  const hasHeader = Boolean(title) || (showCloseButton && Boolean(closeLabel));

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={title ? titleId : undefined}
      aria-describedby={description ? descriptionId : undefined}
      aria-label={title ? undefined : fallbackLabel}
      onCancel={handleCancel}
      className={`inset-0 mx-auto my-auto w-[calc(100%-2rem)] ${DIALOG_MAX_WIDTH[maxWidth]} overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-text)] shadow-xl transition-all backdrop:bg-black/50 backdrop:backdrop-blur-sm`}
    >
      <div className="scroll-thin flex max-h-[85dvh] flex-col overflow-y-auto p-5 sm:p-6">
        {hasHeader ? (
          <div className="mb-4 flex shrink-0 items-start justify-between gap-4 border-b border-[var(--color-border-subtle)] pb-2">
            <div className="min-w-0">
              {title ? (
                <h2 id={titleId} className="break-words text-lg font-semibold text-[var(--color-text)]">
                  {title}
                </h2>
              ) : null}
              {description ? (
                <p id={descriptionId} className="mt-0.5 text-sm text-[var(--color-text-muted)]">
                  {description}
                </p>
              ) : null}
            </div>
            {showCloseButton && closeLabel ? (
              <IconButton aria-label={closeLabel} variant="ghost" size="sm" onClick={onClose} icon={<X className="h-5 w-5" aria-hidden="true" />} />
            ) : null}
          </div>
        ) : null}
        <div className="flex-1">{children}</div>
      </div>
    </dialog>
  );
};
