import React from 'react';
import { TextLink } from '@/shared/ui';
import { storePath } from '@/shared/navigation';
import type { AssistantBlock } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { AssistantProductCard } from './AssistantProductCard';

interface AssistantBlocksProps {
  blocks: AssistantBlock[];
  onQuickReply: (text: string) => void;
  disabled: boolean;
}

/** Dibuja cada bloque tipado del asistente. No hay ninguna acción automática: todo requiere un clic. */
export const AssistantBlocks: React.FC<AssistantBlocksProps> = ({ blocks, onQuickReply, disabled }) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-2">
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'AssistantTextBlock':
            return (
              <p key={index} className="text-sm text-[var(--color-text)] whitespace-pre-line">
                {block.text}
              </p>
            );
          case 'AssistantProductRefsBlock':
          case 'AssistantComparisonBlock':
            return (
              <div key={index} className="space-y-2">
                {block.productIds.map((id) => (
                  <AssistantProductCard key={id} productId={id} />
                ))}
              </div>
            );
          case 'AssistantVariantPromptBlock':
            return (
              <p key={index} className="text-sm text-[var(--color-text)]">
                {block.promptText}{' '}
                <TextLink to={storePath.product(block.productId)} underline="always">
                  {t('storefront.product.viewOptions')}
                </TextLink>
              </p>
            );
          case 'AssistantQuickRepliesBlock':
            return (
              <div key={index} className="flex flex-wrap gap-2">
                {block.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    disabled={disabled}
                    onClick={() => onQuickReply(option)}
                    className="min-h-[44px] px-3 rounded-full border border-[var(--color-primary)] text-sm text-[var(--color-primary)] bg-[var(--color-surface)] disabled:opacity-50"
                  >
                    {option}
                  </button>
                ))}
              </div>
            );
          case 'AssistantCartSummaryRequestBlock':
            return (
              <TextLink key={index} to={storePath.cart()} standalone className="text-sm">
                {t('storefront.assistant.viewCart')}
              </TextLink>
            );
          case 'AssistantHandoffNoticeBlock':
            return (
              <p key={index} role="status" className="text-sm font-medium p-2 rounded-lg bg-[var(--color-surface-subtle)] text-[var(--color-text)]">
                {block.reason}
              </p>
            );
        }
      })}
    </div>
  );
};
