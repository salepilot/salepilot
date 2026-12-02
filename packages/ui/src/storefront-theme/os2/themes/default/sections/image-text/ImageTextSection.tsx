import React from 'react';
import { useTranslation } from '../../../../../../i18n/index';
import { StoryBlock } from '../../../../../../commerce/organisms/StoryBlock';
import { readImage, readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Historia de la marca: texto e imagen opcional. Sin cuerpo no se muestra, igual que en la portada anterior. */
export const ImageTextSection: React.FC<SectionComponentProps> = ({ settings, context }) => {
  const { t } = useTranslation();
  const body = readText(settings, 'body');
  if (!body) return null;

  return (
    <StoryBlock
      title={readText(settings, 'title') || t('storefront.home.storyTitle')}
      body={body}
      image={readImage(settings, 'image')}
      hasAccent={context.hasAccent}
    />
  );
};
