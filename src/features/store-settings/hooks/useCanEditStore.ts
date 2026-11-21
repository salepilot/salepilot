import { useSession } from '@/shared/session';

/** Experiencia de la interfaz: quién puede editar la tienda. El servidor decide el acceso real. */
export const useCanEditStore = (): boolean => {
  const { user } = useSession();
  return user?.role === 'owner' || user?.role === 'admin';
};

/** Solo la persona propietaria gestiona proveedores de pago, reglas de compra y extensiones (el servidor lo valida). */
export const useIsStoreOwner = (): boolean => {
  const { user } = useSession();
  return user?.role === 'owner';
};
