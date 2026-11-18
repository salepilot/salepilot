import { ulid } from 'ulid';

/** Id opaco con prefijo legible (`usr_…`, `tenant_…`, `req_…`), igual que los del contrato. */
export const newId = (prefix: string): string => `${prefix}_${ulid()}`;
