import React from 'react';
import { Icon, TextLink } from '@/shared/ui';
import { ProductImage } from '@/shared/ui/commerce/atoms';
import { useTranslation } from '@/shared/i18n';
import type { MessageViewModel } from '../api/mappers';

const FILE_ICON = { audio: 'Mic', video: 'Video', document: 'FileText' } as const;

interface MessageContentProps {
  message: MessageViewModel;
}

/** Cuerpo de un mensaje según su tipo. La burbuja (autor, color, hora y entrega) vive en `MessageBubble`. */
export const MessageContent: React.FC<MessageContentProps> = ({ message }) => {
  const { t } = useTranslation();

  const caption = message.text ? <p className="whitespace-pre-wrap wrap-anywhere">{message.text}</p> : null;

  switch (message.type) {
    case 'image':
      return (
        <div className="space-y-2">
          {message.mediaUrl && (
            <ProductImage
              src={message.mediaUrl}
              alt={t('conversations.messages.sentImage')}
              aspectRatio="free"
              className="rounded-lg max-w-full max-h-64 border border-[var(--color-border)]"
            />
          )}
          {caption}
        </div>
      );
    case 'location':
      return (
        <div className="space-y-2">
          <div className="bg-[var(--color-surface-subtle)] rounded-lg p-3 flex items-center gap-3 border border-[var(--color-border)] text-[var(--color-text)]">
            <Icon name="MapPin" size={20} className="shrink-0 text-[var(--color-primary)]" />
            <p className="text-xs font-bold">{t('conversations.messages.locationShared')}</p>
          </div>
          {caption}
        </div>
      );
    case 'audio':
    case 'video':
    case 'document': {
      const label = t(`conversations.messages.${message.type}`);
      return (
        <div className="space-y-2">
          <p className="flex items-center gap-2 font-medium">
            <Icon name={FILE_ICON[message.type]} size={16} />
            {label}
          </p>
          {/* Los archivos del cliente llegan sin subtítulos ni transcripción: se ofrece el archivo como alternativa. */}
          {message.mediaUrl && message.type === 'audio' && (
            // eslint-disable-next-line jsx-a11y/media-has-caption -- archivo del cliente sin pista de subtítulos; se ofrece el enlace al archivo
            <audio controls preload="none" src={message.mediaUrl} aria-label={label} className="w-56 max-w-full" />
          )}
          {message.mediaUrl && message.type === 'video' && (
            // eslint-disable-next-line jsx-a11y/media-has-caption -- archivo del cliente sin pista de subtítulos; se ofrece el enlace al archivo
            <video controls preload="metadata" src={message.mediaUrl} aria-label={label} className="max-h-64 w-full max-w-full rounded-lg border border-[var(--color-border)]" />
          )}
          {message.mediaUrl && (
            <TextLink href={message.mediaUrl} external tone="inherit" className="text-xs">
              {t('conversations.messages.openMedia')}
            </TextLink>
          )}
          {caption}
        </div>
      );
    }
    default:
      return <p className="whitespace-pre-wrap wrap-anywhere leading-relaxed">{message.text}</p>;
  }
};
