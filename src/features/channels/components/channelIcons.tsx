import React from 'react';
import { FacebookBrandIcon, Icon, InstagramBrandIcon } from '@/shared/ui';

interface ChannelTypeIconProps {
  type: 'whatsapp' | 'instagram' | 'messenger' | 'webchat' | 'web_chat';
  size?: number;
  className?: string;
}

/** Icono del tipo de canal: lucide para WhatsApp y web; glifos de marca de `shared/ui` para Instagram y Messenger. */
export const ChannelTypeIcon: React.FC<ChannelTypeIconProps> = ({ type, size = 20, className }) => {
  if (type === 'instagram') return <Icon icon={InstagramBrandIcon} size={size} className={className} />;
  if (type === 'messenger') return <Icon icon={FacebookBrandIcon} size={size} className={className} />;
  if (type === 'whatsapp') return <Icon name="MessageSquare" size={size} className={className} />;
  return <Icon name="Globe" size={size} className={className} />;
};
