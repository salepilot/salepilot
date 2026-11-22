import type { ReactNode } from 'react';
import { Dialog as DialogView } from '@salepilot/ui';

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
 * Diálogo modal del Control Plane (vista en packages/ui, R10-CP-06). Siempre con título visible y sin botón de cerrar:
 * las acciones del contenido (cancelar o confirmar) son la única salida en los flujos de suspender o reactivar.
 */
export const Dialog = ({ open, onClose, title, description, dismissible = true, children }: DialogProps) => (
  <DialogView isOpen={open} onClose={onClose} title={title} description={description} dismissible={dismissible} maxWidth="lg" showCloseButton={false}>
    {children}
  </DialogView>
);
