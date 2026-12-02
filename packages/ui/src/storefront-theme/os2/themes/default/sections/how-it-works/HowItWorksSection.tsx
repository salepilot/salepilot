import React from 'react';
import { useTranslation } from '../../../../../../i18n/index';
import { HowItWorks } from '../../../../../../commerce/organisms/HowItWorks';
import { readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Pasos numerados que escribe el negocio; viven como bloques para poder agregarlos y reordenarlos. */
export const HowItWorksSection: React.FC<SectionComponentProps> = ({ settings, blocks }) => {
  const { t } = useTranslation();
  const steps = (blocks.step ?? [])
    .map((block) => ({
      title: readText(block.settings, 'title'),
      description: readText(block.settings, 'description'),
    }))
    .filter((step) => step.title.trim() !== '' || step.description.trim() !== '');
  if (steps.length === 0) return null;

  return <HowItWorks title={readText(settings, 'heading') || t('storefront.home.howItWorksTitle')} steps={steps} />;
};
