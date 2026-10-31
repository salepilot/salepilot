import React, { useContext, useState } from 'react';
import { UNSAFE_DataRouterContext } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Switch, UnsavedChangesGuard } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';

/**
 * Muestra en vivo de `UnsavedChangesGuard`. El componente usa el bloqueo de navegación, que solo existe con un
 * enrutador de datos (el del panel); en un enrutador simple se indica y no se monta.
 */
export const DesignSystemOrganismGuardSample: React.FC = () => {
  const { t } = useTranslation();
  const [isDirty, setIsDirty] = useState(false);
  const hasDataRouter = useContext(UNSAFE_DataRouterContext) !== null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('designSystem.samples.organisms.guardTitle')}</CardTitle>
        <CardDescription>{t('designSystem.samples.organisms.guardDescription')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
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
      </CardContent>
    </Card>
  );
};
