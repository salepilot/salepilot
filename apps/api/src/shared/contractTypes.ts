import type { operations } from '@salepilot/contract';

export type OperationId = keyof operations;

/** Cuerpo JSON de la respuesta con el estado indicado, tal como lo declara el contrato. */
export type JsonResponse<Id extends OperationId, Status extends number> = operations[Id]['responses'] extends {
  [Key in Status]: { content: { 'application/json': infer Body } };
}
  ? Body
  : never;
