import React from 'react';
import { Chip, Icon, SourcesFooter, TextLink } from '@/shared/ui';
import { storePath } from '@/shared/navigation';
import type { AssistantBlock } from '@/shared/api';
import { useTranslation } from '@/shared/i18n';
import { AssistantComparison } from './AssistantComparison';
import { AssistantProductCard } from './AssistantProductCard';
import { AssistantVariantPrompt } from './AssistantVariantPrompt';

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
              <p key={index} className="text-sm whitespace-pre-line">
                {block.text}
              </p>
            );
          case 'AssistantProductRefsBlock':
            return (
              <div key={index} className="space-y-2">
                {block.productIds.map((id) => (
                  <AssistantProductCard key={id} productId={id} />
                ))}
              </div>
            );
          case 'AssistantComparisonBlock':
            return (
              <AssistantComparison
                key={index}
                productIds={block.productIds}
                attributeKeys={block.attributeKeys}
              />
            );
          case 'AssistantVariantPromptBlock':
            return (
              <AssistantVariantPrompt
                key={index}
                productId={block.productId}
                promptText={block.promptText}
              />
            );
          case 'AssistantQuickRepliesBlock':
            return (
              <div
                key={index}
                className="flex flex-wrap gap-2"
                role="group"
                aria-label={t('storefront.assistant.quickRepliesLabel')}
              >
                {block.options.map((option) => (
                  <Chip key={option} shape="pill" disabled={disabled} onClick={() => onQuickReply(option)}>
                    {option}
                  </Chip>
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
              <p
                key={index}
                role="status"
                className="flex items-start gap-2 text-sm font-medium p-2 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-[var(--color-text)]"
              >
                <Icon name="UserRound" size={16} className="mt-0.5 shrink-0" />
                <span>{block.reason}</span>
              </p>
            );
          case 'AssistantSourcesBlock':
            return <SourcesFooter key={index} sources={block.sources} confidence={block.confidence} />;
        }
      })}
    </div>
  );
};
