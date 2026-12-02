import React from 'react';
import { useTranslation } from '../../../../../../i18n/index';
import { PartnersBlock } from '../../../../../../commerce/organisms/PartnersBlock';
import { readImage, readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';

interface PartnerItem {
  name: string;
  url: string;
  width: number;
  height: number;
}

/** Logos de marcas y aliados; el nombre del bloque es el texto alternativo de la imagen. */
export const PartnersSection: React.FC<SectionComponentProps> = ({ settings, blocks }) => {
  const { t } = useTranslation();
  const items = (blocks.partner ?? [])
    .map((block) => {
      const image = readImage(block.settings, 'image');
      return image
        ? {
            name: readText(block.settings, 'name') || image.alt,
            url: image.url,
            width: image.width,
            height: image.height,
          }
        : null;
    })
    .filter((item): item is PartnerItem => item !== null);
  if (items.length === 0) return null;

  return <PartnersBlock title={readText(settings, 'heading') || t('storefront.home.partnersTitle')} items={items} />;
};
