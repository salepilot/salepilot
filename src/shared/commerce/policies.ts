import type { components } from '../api/schema';
import { storePath } from '@/shared/navigation';

type StoreConfig = components['schemas']['StoreConfig'];

/** Políticas que la tienda muestra en páginas internas, con el texto que aporta el negocio. */
export const POLICY_KEYS = ['shipping', 'returns', 'warranty', 'withdrawal'] as const;
export type PolicyKey = (typeof POLICY_KEYS)[number];

export const isPolicyKey = (value: string | undefined): value is PolicyKey =>
  POLICY_KEYS.some((key) => key === value);

export const getPolicyText = (config: StoreConfig, key: PolicyKey): string => {
  switch (key) {
    case 'shipping':
      return config.policies.shipping;
    case 'returns':
      return config.policies.returns;
    case 'warranty':
      return config.policies.warranty;
    case 'withdrawal':
      return config.policies.rightOfWithdrawal;
  }
};

export const policyPath = (key: PolicyKey): string => storePath.policy(key);

/** Primer párrafo de una política: sirve para avisos cortos (banner, resumen). */
export const firstParagraph = (text: string): string => text.split(/\n\s*\n/)[0]?.trim() ?? '';

/** Solo enlaces http(s) del negocio; cualquier otro esquema se descarta. */
export const safeExternalUrl = (url: string | null | undefined): string | undefined => {
  if (!url) return undefined;
  return /^https?:\/\//i.test(url.trim()) ? url.trim() : undefined;
};
