import { useMemo } from 'react';
import { v4 as uuidv4 } from 'uuid';

export const useIdempotencyKey = (checkoutId: string) => {
  return useMemo(() => {
    const key = sessionStorage.getItem(`idempotency-key-${checkoutId}`);
    if (key) return key;
    const newKey = uuidv4();
    sessionStorage.setItem(`idempotency-key-${checkoutId}`, newKey);
    return newKey;
  }, [checkoutId]);
};
