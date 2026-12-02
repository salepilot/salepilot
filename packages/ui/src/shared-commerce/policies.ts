import type { components } from '@salepilot/contract';
import { storePath } from '../navigation/storePaths';

type StoreConfig = components['schemas']['StoreConfig'];

/** Autoridad de protección al consumidor en Colombia (enlace exigido por la Ley 1480). */
export const CONSUMER_AUTHORITY_URL = 'https://www.sic.gov.co';

/** Políticas que la tienda muestra en páginas internas, con el texto que aporta el negocio. */
export const POLICY_KEYS = [
  'terms',
  'privacy',
  'shipping',
  'returns',
  'warranty',
  'withdrawal',
  'paymentReversal',
  'pqr',
] as const;
export type PolicyKey = (typeof POLICY_KEYS)[number];

export const isPolicyKey = (value: string | undefined): value is PolicyKey =>
  POLICY_KEYS.some((key) => key === value);

export const getPolicyText = (config: StoreConfig, key: PolicyKey): string => {
  switch (key) {
    case 'terms':
      return config.policies.terms ?? '';
    case 'privacy':
      return config.policies.privacy ?? '';
    case 'shipping':
      return config.policies.shipping ?? '';
    case 'returns':
      return config.policies.returns ?? '';
    case 'warranty':
      return config.policies.warranty ?? '';
    case 'withdrawal':
      return config.policies.rightOfWithdrawal ?? '';
    case 'paymentReversal':
      return config.policies.paymentReversal ?? '';
    case 'pqr':
      return config.policies.pqr ?? '';
  }
};

export const policyPath = (key: PolicyKey): string => storePath.policy(key);

/** `withdrawal` es la ruta pública; el contrato guarda el texto en `rightOfWithdrawal`. */
export const policyVersionLabel = (config: StoreConfig | undefined): string | null => {
  if (!config?.policiesVersion) return null;
  return `v${config.policiesVersion}`;
};

/** Primer párrafo de una política: sirve para avisos cortos (banner, resumen). */
export const firstParagraph = (text: string): string => text.split(/\n\s*\n/)[0]?.trim() ?? '';

/** Solo enlaces http(s) del negocio; cualquier otro esquema se descarta. */
export const safeExternalUrl = (url: string | null | undefined): string | undefined => {
  if (!url) return undefined;
  return /^https?:\/\//i.test(url.trim()) ? url.trim() : undefined;
};
