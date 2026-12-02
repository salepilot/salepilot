import type { components } from '@salepilot/contract';

type Schemas = components['schemas'];

/** Datos de muestra tipados con el contrato (`packages/contract`): la forma es la del API, el contenido es de ejemplo. */
export const SAMPLE_CONTRACT = {
  externalUrl: 'https://example.com',
  sources: [
    { type: 'product', id: 'prd_demo_1', label: 'Camiseta básica' },
    { type: 'policy', id: 'pol_demo_1', label: 'Política de devoluciones' },
  ] satisfies Schemas['BotSource'][],
} as const;
