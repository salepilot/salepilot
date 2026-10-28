import { useId, useState } from 'react';
import { Select, useToast } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { useAuth } from '../model/AuthContext';

/** Selector de negocio de la barra superior. Solo aparece si la persona pertenece a más de uno. */
export const BusinessSwitcher = () => {
  const { t } = useTranslation();
  const { user, memberships, switchTenant } = useAuth();
  const { showError } = useToast();
  const [isSwitching, setIsSwitching] = useState(false);
  const selectId = useId();

  if (memberships.length < 2 || !user) return null;

  const handleChange = async (tenantId: string) => {
    if (tenantId === user.tenantId) return;
    setIsSwitching(true);
    try {
      await switchTenant(tenantId);
    } catch {
      showError(t('layout.businessSwitcher.error'));
    } finally {
      setIsSwitching(false);
    }
  };

  return (
    <div className="min-w-0 max-w-[9.5rem] sm:max-w-[14rem]">
      <label htmlFor={selectId} className="sr-only">
        {t('layout.businessSwitcher.label')}
      </label>
      <Select
        id={selectId}
        value={user.tenantId}
        disabled={isSwitching}
        onChange={(event) => void handleChange(event.target.value)}
        className="min-h-[40px] py-1.5 text-xs font-semibold truncate"
        options={memberships.map((membership) => ({ value: membership.tenantId, label: membership.name }))}
      />
    </div>
  );
};
