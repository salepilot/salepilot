import React from 'react';
import { TextLink } from '@/shared/ui';
import { useProductById } from '@/shared/commerce';
import { storePath } from '@/shared/navigation';
import { useTranslation } from '@/shared/i18n';
import { readAssistantConversationId } from '../hooks/useAssistantChat';

interface AssistantVariantPromptProps {
  productId: string;
  promptText: string;
}

/** Enlace a la ficha real: resuelve el slug por id; si falla, deja el texto sin enlace roto. */
export const AssistantVariantPrompt: React.FC<AssistantVariantPromptProps> = ({ productId, promptText }) => {
  const { t } = useTranslation();
  const { data: product } = useProductById(productId);

  return (
    <p className="text-sm text-[var(--color-text)]">
      {promptText}{' '}
      {product && (
        <TextLink to={storePath.product(product.slug, readAssistantConversationId())} underline="always">
          {t('storefront.product.viewOptions')}
        </TextLink>
      )}
    </p>
  );
};
