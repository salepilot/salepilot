import { useEffect, useId, useRef, type ReactNode } from 'react';

export interface DialogProps {
  open: boolean;
  /** Cierra el diálogo. Con `dismissible={false}` Escape y el clic fuera no lo llaman: solo los botones del contenido. */
  onClose: () => void;
  title: string;
  /** Texto de apoyo bajo el título (referenciado por `aria-describedby`). */
  description?: string;
  /** `false` en acciones destructivas: no se cierra por Escape ni por clic fuera, para no perder lo escrito. */
  dismissible?: boolean;
  children: ReactNode;
}

/**
 * Diálogo modal nativo (`<dialog>` + `showModal`): foco atrapado y resto de la página inerte por el navegador. Lleva
 * `aria-labelledby` al título y, al cerrar, devuelve el foco al elemento que lo abrió. Con `dismissible={false}`
 * (acciones destructivas) solo se cierra con los botones del contenido.
 */
export const Dialog = ({ open, onClose, title, description, dismissible = true, children }: DialogProps) => {
  const ref = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return undefined;
    if (open && !dialog.open) {
      trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      dialog.showModal();
    }
    if (!open && dialog.open) {
      dialog.close();
      // Si el botón que abrió el diálogo ya no existe (p. ej. «Suspender» pasó a «Reactivar»), la pantalla decide el foco.
      if (trigger.current?.isConnected) trigger.current.focus({ preventScroll: true });
      trigger.current = null;
    }
    return undefined;
  }, [open]);

  // Clic en el fondo (el propio <dialog>, no su contenido): listener nativo, no un manejador de JSX sobre un elemento no interactivo.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || !dismissible) return undefined;
    const onBackdropClick = (event: MouseEvent): void => {
      if (event.target === dialog) onClose();
    };
    dialog.addEventListener('click', onBackdropClick);
    return () => dialog.removeEventListener('click', onBackdropClick);
  }, [dismissible, onClose]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        // Escape: el navegador cierra el diálogo por su cuenta; aquí decide el contenido (React controla `open`).
        event.preventDefault();
        if (dismissible) onClose();
      }}
      className="m-auto w-[calc(100vw-2rem)] max-w-lg rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-0 text-[var(--color-text)] shadow-xl backdrop:bg-black/50"
    >
      {open ? (
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col gap-4 overflow-y-auto p-5 sm:p-6">
          <div className="flex flex-col gap-1">
            <h2 id={titleId} className="break-words text-lg font-semibold">
              {title}
            </h2>
            {description ? (
              <p id={descriptionId} className="text-sm text-[var(--color-text-muted)]">
                {description}
              </p>
            ) : null}
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
};
