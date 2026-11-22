import React, { useContext, useState } from 'react';
import { UNSAFE_DataRouterContext } from 'react-router-dom';
import { ContactRegistrationForm } from '@/shared/ui';
import { useTranslation } from '@/shared/i18n';
import { DS_LAYERS } from '../designSystemShowcase.constants';
import { DsBlock } from './DsBlock';

/**
 * Muestra en vivo de `ContactRegistrationForm` (el mismo de Contactos y la bandeja). Usa la guarda de cambios,
 * que solo existe con un enrutador de datos; en uno simple se indica y no se monta. No llama a ninguna API.
 */
export const DesignSystemContactFormSample: React.FC = () => {
  const { t } = useTranslation();
  const [registered, setRegistered] = useState(false);
  const hasDataRouter = useContext(UNSAFE_DataRouterContext) !== null;

  return (
    <DsBlock
      title={t('designSystem.samples.organisms.contactFormTitle')}
      description={t('designSystem.samples.organisms.contactFormDescription')}
      layers={[DS_LAYERS.organism]}
    >
      {hasDataRouter ? (
        <div className="max-w-xl space-y-3">
          <ContactRegistrationForm
            onRegister={() => Promise.resolve(true)}
            onRegistered={() => setRegistered(true)}
            onCancel={() => setRegistered(false)}
          />
          {registered && (
            <p role="status" className="text-sm text-[var(--color-success-text)]">
              {t('designSystem.samples.organisms.contactFormRegistered')}
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs text-[var(--color-text-muted)]">{t('designSystem.samples.organisms.guardNeedsRouter')}</p>
      )}
    </DsBlock>
  );
};
