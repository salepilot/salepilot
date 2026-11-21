import { useEffect, useState } from 'react';
import { nowMs } from '@/shared/lib';

/** Segundos que faltan hasta `until` (marca de tiempo en ms); 0 cuando ya pasó o no hay espera. Se actualiza cada segundo. */
export const useCountdown = (until: number | null): number => {
  const [now, setNow] = useState(nowMs);

  useEffect(() => {
    if (until === null) return undefined;
    // Primera lectura al instante (en un temporizador, no en el cuerpo del efecto) y luego cada segundo.
    const first = setTimeout(() => setNow(nowMs()), 0);
    const interval = setInterval(() => setNow(nowMs()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
    };
  }, [until]);

  return until === null ? 0 : Math.max(0, Math.ceil((until - now) / 1000));
};
