import React from 'react';
import { useTranslation } from '../../../../../../i18n/index';
import { FaqBlock } from '../../../../../../commerce/organisms/FaqBlock';
import { readText } from '../../../../renderer/settings';
import type { SectionComponentProps } from '../../../../renderer/types';

/** Preguntas frecuentes como bloques repetibles: el negocio puede agregar, quitar y reordenar. */
export const FaqSection: React.FC<SectionComponentProps> = ({ settings, blocks }) => {
  const { t } = useTranslation();
  const items = (blocks.faq_item ?? [])
    .map((block) => ({
      question: readText(block.settings, 'question'),
      answer: readText(block.settings, 'answer'),
    }))
    .filter((item) => item.question.trim() !== '' && item.answer.trim() !== '');
  if (items.length === 0) return null;

  return <FaqBlock title={readText(settings, 'heading') || t('storefront.home.faqTitle')} items={items} />;
};
