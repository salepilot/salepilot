import { storePath } from '@/shared/navigation';
import type { PolicyKey } from '@/shared/commerce/policies';

/**
 * URL pública de una política en la tienda. Conserva la query y el fragmento de la dirección pública
 * (el mock de desarrollo los usa para abrir la tienda con los datos ya publicados).
 */
export const policyPublicUrl = (publicUrl: string, key: PolicyKey): string | undefined => {
  if (!publicUrl) return undefined;
  try {
    const url = new URL(publicUrl);
    url.pathname = storePath.policy(key);
    return url.toString();
  } catch {
    return undefined;
  }
};
