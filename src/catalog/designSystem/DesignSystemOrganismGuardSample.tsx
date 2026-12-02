import React, { useContext, useState } from 'react';
import { UNSAFE_DataRouterContext } from 'react-router-dom';
import { Switch, UnsavedChangesGuard } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { DS_LAYERS } from '../designSystemShowcase.constants';
import { DsBlock } from './DsBlock';

/**
 * Muestra en vivo de `UnsavedChangesGuard`. El componente usa el bloqueo de navegación, que solo existe con un
 * enrutador de datos (el del panel); en un enrutador simple se indica y no se monta.
 */
export const DesignSystemOrganismGuardSample: React.FC = () => {
  const { t } = useTranslation();
  const [isDirty, setIsDirty] = useState(false);
  const hasDataRouter = useContext(UNSAFE_DataRouterContext) !== null;

  return (
    <DsBlock title={t('designSystem.samples.organisms.guardTitle')} description={t('designSystem.samples.organisms.guardDescription')} layers={[DS_LAYERS.organism]}>
        <Switch
          label={t('designSystem.samples.organisms.guardSwitch')}
          checked={isDirty}
          onChange={(event) => setIsDirty(event.target.checked)}
        />
        {hasDataRouter ? (
          <UnsavedChangesGuard isDirty={isDirty} onDiscard={() => setIsDirty(false)} onSave={() => setIsDirty(false)} />
        ) : (
          <p className="text-xs text-[var(--color-text-muted)]">{t('designSystem.samples.organisms.guardNeedsRouter')}</p>
        )}
    </DsBlock>
  );
};
