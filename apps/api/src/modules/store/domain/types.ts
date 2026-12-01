import type { components } from '@salepilot/contract';

export type StoreStatus = 'draft' | 'published' | 'suspended';

export type StoreLegalData = components['schemas']['StoreLegalData'];
export type StorePolicies = components['schemas']['StorePolicies'];
export type StoreAppearance = components['schemas']['StoreAppearance'];
export type StorePurchaseRules = components['schemas']['StorePurchaseRules'];
export type StoreManualPayments = components['schemas']['StoreManualPayments'];
export type StoreDeliveryOption = components['schemas']['StoreDeliveryOption'];
/** Una opción tal como llega del panel: sin `id` es nueva. */
export type StoreDeliveryOptionInput = components['schemas']['StoreDeliveryOptionsInput']['items'][number];

export type ReadinessKey = components['schemas']['StoreReadiness']['items'][number]['key'];

export interface StoreAssistantSettings {
  enabled: boolean;
  displayName: string | null;
  welcomeMessage: string | null;
  chatStyle: 'classic' | 'modern';
  avatarUrl: string | null;
}

/** Configuración de la tienda de un negocio. Un documento por negocio; `slug` es único entre todos. */
export interface StoreSettingsRecord {
  tenantId: string;
  slug: string;
  status: StoreStatus;
  suspendedReason: string | null;
  /** Control de concurrencia: se envía de vuelta al guardar y sube con cada cambio. */
  version: number;
  legalData: StoreLegalData;
  policies: StorePolicies;
  policiesVersion: number;
  policiesUpdatedAt: Date | null;
  pqrChannelUrl: string;
  termsUrl: string;
  privacyUrl: string;
  assistant: StoreAssistantSettings;
  /** Fecha (YYYY-MM-DD) en que una persona validó los textos legales; sin ella no se publica. */
  legalReviewedDate: string | null;
  appearance: StoreAppearance;
  publishedAppearance: StoreAppearance;
  /** Versión de la apariencia que sirve hoy la tienda; `null` si nunca se publicó una versión. */
  publishedAppearanceVersionId: string | null;
  /** Copia del RUT subida por el panel. Privada: nunca sale en la API pública ni se muestra su clave. */
  rutFile: StoreRutFileRecord | null;
  purchaseRules: StorePurchaseRules;
  manualPayments: StoreManualPayments;
  /** Opciones de entrega que define el negocio (hasta 5). Ningún costo se inventa: nace vacía. */
  deliveryOptions: StoreDeliveryOption[];
  /** Extensiones registradas que el propietario encendió. */
  enabledExtensions: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface StoreRutFileRecord {
  /** Clave en el almacenamiento (`{tenantId}/rut/{id}.{ext}`). */
  key: string;
  fileName: string;
  uploadedAt: Date;
}

/** Copia inmutable de las políticas publicadas: prueba qué texto aceptó cada comprador. */
export interface PolicyVersionRecord {
  id: string;
  tenantId: string;
  version: number;
  policies: StorePolicies;
  publishedAt: Date;
  publishedByName: string;
}

/** Versión inmutable de la apariencia, creada al publicar. */
export interface AppearanceVersionRecord {
  id: string;
  tenantId: string;
  appearance: StoreAppearance;
  publishedAt: Date;
  publishedById: string;
  publishedByName: string;
}

/** Imagen subida a la biblioteca de medios de la tienda. */
export interface MediaAssetRecord {
  id: string;
  tenantId: string;
  url: string;
  fileName: string;
  width: number;
  height: number;
  createdAt: Date;
}

/** Lo que el panel puede cambiar con `PUT /store-settings`. */
export interface StoreSettingsChange {
  version: number;
  /** Si llega, un guardado que cambie las políticas exige que sigan en esta versión. */
  policiesVersion?: number;
  legalData: StoreLegalData;
  policies: StorePolicies;
  pqrChannelUrl: string;
  termsUrl: string;
  privacyUrl: string;
  assistant: StoreAssistantSettings;
  legalReviewedDate: string | null;
}
