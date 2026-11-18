import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { z } from 'zod';

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'] as const;
export type HttpMethod = (typeof HTTP_METHODS)[number];

const recordSchema = z.record(z.string(), z.unknown());

const contractSchema = z.object({
  paths: z.record(z.string(), recordSchema),
  components: z.object({ schemas: recordSchema }).passthrough(),
});

export type ContractDocument = z.infer<typeof contractSchema>;

/** Ruta por defecto: `api/openapi.yaml` en la raíz del repositorio. */
export const DEFAULT_CONTRACT_PATH = fileURLToPath(new URL('../../../../../api/openapi.yaml', import.meta.url));

export const loadContract = (path: string = DEFAULT_CONTRACT_PATH): ContractDocument =>
  contractSchema.parse(parse(readFileSync(path, 'utf8')));

export const isHttpMethod = (value: string): value is HttpMethod => HTTP_METHODS.some((method) => method === value);

export const isRecord = (value: unknown): value is Record<string, unknown> => recordSchema.safeParse(value).success;
