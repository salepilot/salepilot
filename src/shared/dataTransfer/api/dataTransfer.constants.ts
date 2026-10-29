import type { TranslationKey } from '@/shared/i18n/types';

type BadgeVariant = 'success' | 'warning' | 'info' | 'danger' | 'neutral' | 'primary';
import type { ExportJobViewModel, ImportJobViewModel, TransferEntity } from './mappers';
import { catalogCsvTemplate } from '../catalogTemplate';
import { contactsCsvTemplate, ordersCsvTemplate } from '../importTemplates';

export const EMPTY_TRANSFER_ERROR = 'Respuesta vacía del servidor (importaciones y exportaciones)';

/** Mientras haya un trabajo en curso se consulta cada pocos segundos. */
export const TRANSFER_POLL_MS = 2_000;

/** Campos del multipart de POST /imports (identificadores del contrato). */
export const IMPORT_FORM_FIELD = { entity: 'entity', file: 'file' } as const;

export const EXPORT_STATUS_VARIANT: Record<ExportJobViewModel['status'], BadgeVariant> = {
  queued: 'info',
  running: 'info',
  ready: 'success',
  failed: 'danger',
  expired: 'neutral',
};

export const IMPORT_STATUS_VARIANT: Record<ImportJobViewModel['status'], BadgeVariant> = {
  validating: 'info',
  ready: 'success',
  invalid: 'danger',
  applying: 'info',
  completed: 'success',
  failed: 'danger',
};

export const CSV_ACCEPT = '.csv,text/csv';

/** Plantilla descargable por entidad (hoy solo el catálogo tiene una definida). */
export const ENTITY_TEMPLATE: Partial<Record<TransferEntity, { filename: string; build: () => string }>> = {
  catalog_products: { filename: 'salepilot-plantilla-productos.csv', build: catalogCsvTemplate },
  contacts: { filename: 'salepilot-plantilla-contactos.csv', build: contactsCsvTemplate },
  orders: { filename: 'salepilot-plantilla-pedidos.csv', build: ordersCsvTemplate },
};

/** Campo opcional del multipart: la persona declara que tiene la autorización de los titulares. */
export const AUTHORIZATION_FORM_FIELD = 'authorizationConfirmed';

/** Entidades con datos personales: exigen la declaración de autorización antes de subir el archivo. */
export const ENTITIES_WITH_AUTHORIZATION: readonly TransferEntity[] = ['contacts'];

/** Guía corta de cada entidad (qué columnas son obligatorias y la regla principal). */
export const ENTITY_IMPORT_HINT: Record<TransferEntity, TranslationKey> = {
  catalog_products: 'dataTransfer.import.hint.catalog_products',
  orders: 'dataTransfer.import.hint.orders',
  contacts: 'dataTransfer.import.hint.contacts',
};

export const ENTITY_LABEL: Record<TransferEntity, TranslationKey> = {
  catalog_products: 'dataTransfer.entity.catalog_products',
  orders: 'dataTransfer.entity.orders',
  contacts: 'dataTransfer.entity.contacts',
};

export const EXPORT_STATUS_LABEL: Record<ExportJobViewModel['status'], TranslationKey> = {
  queued: 'dataTransfer.exportStatus.queued',
  running: 'dataTransfer.exportStatus.running',
  ready: 'dataTransfer.exportStatus.ready',
  failed: 'dataTransfer.exportStatus.failed',
  expired: 'dataTransfer.exportStatus.expired',
};

export const IMPORT_STATUS_LABEL: Record<ImportJobViewModel['status'], TranslationKey> = {
  validating: 'dataTransfer.importStatus.validating',
  ready: 'dataTransfer.importStatus.ready',
  invalid: 'dataTransfer.importStatus.invalid',
  applying: 'dataTransfer.importStatus.applying',
  completed: 'dataTransfer.importStatus.completed',
  failed: 'dataTransfer.importStatus.failed',
};

export const EXPORT_ACTIVE_STATUSES: readonly ExportJobViewModel['status'][] = ['queued', 'running'];
export const IMPORT_ACTIVE_STATUSES: readonly ImportJobViewModel['status'][] = ['validating', 'applying'];

/** Códigos de error del contrato que la pantalla explica con un texto propio. */
export const TRANSFER_ERROR_CODES = {
  trialExpired: 'trial_expired',
  planLimitReached: 'plan_limit_reached',
  authorizationRequired: 'authorization_required',
} as const;
