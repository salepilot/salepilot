import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { storePath } from '@/shared/navigation';

/**
 * Después de crear una reserva: si hay que pagar en línea se va a la pasarela (otro sitio) o, si la URL de retorno es
 * de esta misma tienda, se navega sin recargar; sin pago se abre la página de la reserva.
 */
export const useGoToBooking = () => {
  const navigate = useNavigate();
  return useCallback(
    (bookingId: string, paymentUrl: string | null): void => {
      if (!paymentUrl) {
        navigate(storePath.booking(bookingId));
        return;
      }
      const target = new URL(paymentUrl, window.location.href);
      if (target.origin === window.location.origin) {
        navigate(`${target.pathname}${target.search}`);
        return;
      }
      window.location.assign(target.toString());
    },
    [navigate],
  );
};
