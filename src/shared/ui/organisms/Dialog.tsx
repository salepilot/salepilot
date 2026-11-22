import React from 'react';
import { Dialog as DialogView, type DialogProps as DialogViewProps } from '@salepilot/ui';
import { useTranslation } from '@/shared/i18n';

export type DialogProps = Omit<DialogViewProps, 'closeLabel' | 'fallbackLabel'>;

/**
 * Diálogo modal del panel. La vista vive en packages/ui (compartida con apps/admin, R10-CP-06); aquí se inyectan el
 * nombre del botón de cerrar y el nombre accesible por defecto.
 */
export const Dialog: React.FC<DialogProps> = (props) => {
  const { t } = useTranslation();
  return <DialogView {...props} closeLabel={t('ui.closeDialog')} fallbackLabel={t('ui.dialog')} />;
};
