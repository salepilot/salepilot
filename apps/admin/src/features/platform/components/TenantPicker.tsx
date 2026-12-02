import { FormField } from '@salepilot/ui';
import { useResource } from '@/shared/hooks';
import { t } from '@/shared/i18n';
import { RESOURCE } from '@/shared/lib';
import { SELECT_CLASSES } from '@/shared/ui';
import { fetchTenantOptions } from '../api/platformApi';

/** Elige un negocio de la lista de opciones del Control Plane (nombre visible, id interno como valor). */
export const TenantPicker = ({ value, onChange, allowNone = false, error }: { value: string; onChange: (next: string) => void; allowNone?: boolean; error?: string }) => {
  const options = useResource(RESOURCE.tenantOptions, (signal) => fetchTenantOptions(signal));
  return (
    <FormField label={t('platform.tenantLabel')} error={options.error !== null ? t('platform.tenantLoadFailed') : error}>
      <select className={SELECT_CLASSES} value={value} onChange={(event) => onChange(event.target.value)} disabled={options.isLoading}>
        <option value="">{allowNone ? t('platform.noTenant') : t('platform.tenantPlaceholder')}</option>
        {(options.data ?? []).map((tenant) => (
          <option key={tenant.id} value={tenant.id}>
            {tenant.name}
          </option>
        ))}
      </select>
    </FormField>
  );
};
