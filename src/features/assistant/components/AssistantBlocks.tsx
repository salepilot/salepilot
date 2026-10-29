import React from 'react';
import { storePath } from '@/shared/navigation';
import { Link } from 'react-router-dom';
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
                <Link to={storePath.product(block.productId)} className="underline text-[var(--color-primary)]">
                  {t('storefront.product.viewOptions')}
                </Link>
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
              <Link key={index} to={storePath.cart()} className="inline-flex min-h-[44px] items-center underline text-sm text-[var(--color-primary)]">
                {t('storefront.assistant.viewCart')}
              </Link>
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
