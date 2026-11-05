import React from 'react';
import { AlertBanner, TextLink } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { panelPath } from '@/shared/navigation';
import { STORE_TABS, STORE_TAB_PARAM } from '../api/storeSettings.constants';
import type { StoreSettings } from '../api/useStoreSettings';

interface RutReminderProps {
  settings: StoreSettings;
  canEdit: boolean;
}

/** Recordatorio no bloqueante: el RUT es opcional por ahora, pero el panel avisa mientras falte la copia. */
export const RutReminder: React.FC<RutReminderProps> = ({ settings, canEdit }) => {
  const { t } = useTranslation();
  const hasRut = (settings.legalData.rutFileName ?? '').trim() !== '';
  if (hasRut || !canEdit) return null;

  return (
    <AlertBanner variant="info" title={t('storeSettings.rutReminder.title')} description={t('storeSettings.rutReminder.description')}>
      <TextLink to={`${panelPath.storeSettings()}?${STORE_TAB_PARAM}=${STORE_TABS.legal}`}>{t('storeSettings.rutReminder.action')}</TextLink>
    </AlertBanner>
  );
};
