import { z } from 'zod';

const hostListSchema = z.array(z.string().min(1).max(253)).max(50);

/** Ventana de mantenimiento que publica el servidor (todos los campos son opcionales). */
export const maintenanceWindowSchema = z.object({
  active: z.boolean().optional(),
  notice: z.boolean().optional(),
  startsAt: z.string().optional(),
  endsAt: z.string().optional(),
  message: z.string().max(500).optional(),
  statusUrl: z.string().max(2048).optional(),
});

/** Forma validada de `/config.json`: toda entrada externa pasa por Zod (R10-LS-09). */
export const surfaceConfigSchema = z.object({
  panelHosts: hostListSchema,
  marketingHosts: hostListSchema,
  storeHostPatterns: hostListSchema,
  maintenance: maintenanceWindowSchema.optional(),
});

export type SurfaceConfigPayload = z.infer<typeof surfaceConfigSchema>;
