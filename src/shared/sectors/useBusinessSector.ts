import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { apiClient } from '@/shared/api';
import { SECTOR_IDS, type SectorId } from './sectors.constants';

/** Clave de la consulta del sector; quien guarda el perfil la invalida. */
export const BUSINESS_SECTOR_QUERY_KEY = ['business-sector'] as const;

const sectorSchema = z.enum(SECTOR_IDS);

/** El servidor es la fuente de verdad: un valor desconocido se trata como «sin sector». */
export const parseSector = (value: unknown): SectorId | null => {
  const parsed = sectorSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
};

/**
 * Sector del negocio (GET /onboarding/profile). `null` si no lo eligió o si el rol no puede leerlo (403):
 * en ambos casos simplemente no se ofrecen sugerencias.
 */
export const useBusinessSector = (options: { enabled?: boolean } = {}) =>
  useQuery<SectorId | null, Error>({
    queryKey: BUSINESS_SECTOR_QUERY_KEY,
    queryFn: async () => {
      const { data } = await apiClient.GET('/onboarding/profile');
      return parseSector(data?.sector);
    },
    enabled: options.enabled ?? true,
    staleTime: 5 * 60_000,
    retry: false,
  });
