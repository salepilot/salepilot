import { useCallback, useState } from 'react';

/** Una sola fila abierta a la vez: `toggle` abre la pedida y cierra la que estaba abierta. */
export const useSingleOpen = <TId extends string>(initial: TId | null = null) => {
  const [openId, setOpenId] = useState<TId | null>(initial);
  const toggle = useCallback((id: TId) => setOpenId((current) => (current === id ? null : id)), []);
  return { openId, toggle };
};
